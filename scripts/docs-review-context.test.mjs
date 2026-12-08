import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const bundle = await build({
  stdin: {
    contents: `
      export { contextForTargets } from './src/docs/reviewContext'
      export { documents } from './src/docs/fixtures'
      export { initialOptions, docTranslationService, changeBoundary, replaceSegments } from './src/docs/services'
      export { addReviewerComment, reviewEntries } from './src/docs/review'
    `,
    resolveDir: fileURLToPath(new URL('..', import.meta.url)),
  },
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
})
const {
  contextForTargets,
  documents,
  initialOptions,
  docTranslationService,
  changeBoundary,
  replaceSegments,
  addReviewerComment,
  reviewEntries,
} = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
)
const fixture = documents[0]
const initial = () => docTranslationService.translateDocument(fixture.id, initialOptions(fixture))
test('a phrase comment and a change show the whole current alignment, including split continuations', () => {
  let state = initial()
  const blockId = 'd1_p1_summary'
  const block = () => state.blocks.find((b) => b.id === blockId)
  const id = 'd1_p1_summary_t2',
    sibling = 'd1_p1_summary_t2b'
  const source = block().sourceSentences.find((s) => s.id === 'd1_p1_summary_s2').zhText
  const find = (id) => block().targetSentences.find((s) => s.id === id)
  const original = find(id).enText
  const updated = original.replace('should', 'must')
  state = addReviewerComment(
    state,
    blockId,
    id,
    'should',
    'Check the obligation.',
    'Reviewer',
    original.indexOf('should')
  )
  state = { ...state, reviewer: { tracking: true, author: 'Reviewer' } }
  state = replaceSegments(state, new Set([id]), updated)
  const split = changeBoundary(state, blockId, id, 'split', 2)
  state = split.state
  const expected = { source, target: updated + ' ' + find(sibling).enText }
  const entries = reviewEntries(state)
  assert.deepEqual(entries.map((e) => e.kind).sort(), ['comment', 'revision'])
  for (const entry of entries)
    assert.deepEqual(contextForTargets(block(), entry.targetIds), expected)
  const merged = changeBoundary(state, blockId, split.focusId, 'left', 0)
  state = merged.state
  assert.deepEqual(contextForTargets(block(), [merged.focusId]), expected)
})
test('multi-source clauses, footnotes and table cells use their own complete source and current English', () => {
  let state = initial()
  const block = (id) => state.blocks.find((b) => b.id === id)
  const b = block('d1_p1_summary')
  const many = b.targetSentences.find((t) => t.sourceSentenceIds.length > 1)
  const sources = b.sourceSentences
    .filter((s) => many.sourceSentenceIds.includes(s.id))
    .map((s) => s.zhText)
    .join('')
  assert.deepEqual(contextForTargets(b, [many.id]), { source: sources, target: many.enText })
  const footnote = block('d1_p1_note'),
    s = footnote.targetSentences[0]
  assert.deepEqual(contextForTargets(footnote, [s.id]), {
    source: footnote.sourceSentences[0].zhText,
    target: s.enText,
  })
  const table = block('d1_p3_matrix'),
    cell = table.tableRows[1].cells[3]
  const revised = cell.enText + ' for the current reporting period'
  state = replaceSegments(state, new Set([cell.id]), revised)
  assert.deepEqual(contextForTargets(block(table.id), [cell.id]), {
    source: cell.zhText,
    target: revised,
  })
  state = replaceSegments(state, new Set([cell.id]), '')
  assert.deepEqual(contextForTargets(block(table.id), [cell.id]), {
    source: cell.zhText,
    target: '',
  })
})
