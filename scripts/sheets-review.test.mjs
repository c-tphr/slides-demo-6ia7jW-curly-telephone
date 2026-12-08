import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const bundle = await build({
  stdin: {
    contents: `
      export { workbooks } from './src/sheets/fixtures'
      export { initialOptions, workbookTranslationService } from './src/sheets/services'
      export { changeReviewedCells, sheetReviewSegments, storeSheetEnglish } from './src/sheets/review'
      export { addComment, feedbackFor, decideFeedback } from './src/review/model'
    `,
    resolveDir: fileURLToPath(new URL('..', import.meta.url)),
  },
  bundle: true,
  write: false,
  platform: 'node',
  format: 'esm',
})
const {
  workbooks,
  initialOptions,
  workbookTranslationService,
  changeReviewedCells,
  sheetReviewSegments,
  storeSheetEnglish,
  addComment,
  feedbackFor,
  decideFeedback,
} = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
)
function budget() {
  const book = workbooks[0]
  const state = workbookTranslationService.translateWorkbook(book.id, initialOptions(book))
  return { ...state, review: { ...state.review, author: 'Reviewer Lin', tracking: true } }
}
const segment = (state, id) => sheetReviewSegments(state).find((item) => item.id === id)
const entries = (state) => feedbackFor(state.review, sheetReviewSegments(state))

test('a numeric suggestion can be rejected while the grid displays the source amount in USD', () => {
  let state = budget()
  state = storeSheetEnglish(state, segment(state, 'budget_C2'), '123.5')
  state = { ...state, options: { ...state.options, convertRmbToUsd: true } }
  const [entry] = entries(state)
  assert.equal(entry.segment.source, '120.0')
  assert.equal(entry.segment.target, '$180,000')
  assert.equal(entry.original, '120.0')
  assert.equal(entry.proposed, '123.5')
  const decision = decideFeedback(state.review, entry, false)
  state = storeSheetEnglish(
    { ...state, review: decision.file },
    segment(state, 'budget_C2'),
    decision.value,
    undefined,
    true
  )
  assert.equal(state.edits.budget_C2, '120.0')
  assert.equal(entries(state).length, 0)
})

test('SI Vision and sheet inclusion control chart and note feedback without discarding it', () => {
  let state = budget()
  for (const [id, body] of [
    ['note:budget_D5', 'Check sampling terminology.'],
    ['chart:spend:title', 'Check the reporting period.'],
    ['claims_A2', 'Verify claim number.'],
  ]) {
    state = { ...state, review: addComment(state.review, segment(state, id), body, 'Reviewer Lin') }
  }
  const edited = storeSheetEnglish(
    state,
    segment(state, 'note:budget_D5'),
    'Sampling and follow-up costs.'
  )
  assert.equal(
    entries(edited).filter((entry) => entry.segment.target === 'Sampling and follow-up costs.')
      .length,
    2
  )
  const limited = {
    ...edited,
    options: { ...edited.options, includedSheetIds: ['budget'], vlmSheetIds: [] },
  }
  assert.deepEqual(
    entries(limited).map((e) => e.segment.id),
    ['note:budget_D5', 'note:budget_D5']
  )
  assert.equal(entries({ ...limited, options: edited.options }).length, 4)
})

test('propagated cell edits stay individually reviewable at their actual sheet locations', () => {
  let state = budget()
  const statusCells = state.book.sheets.flatMap((s) => s.cells.filter((c) => c.zhText === '待审批'))
  const changes = new Map(statusCells.map((cell) => [cell, 'Awaiting director sign-off']))
  state = changeReviewedCells(state, changes)
  const pending = entries(state)
  assert.ok(pending.some((entry) => entry.segment.location.startsWith('Expense Claim Details')))
  const [entry] = pending
  const decision = decideFeedback(state.review, entry, false)
  state = storeSheetEnglish(
    { ...state, review: decision.file },
    segment(state, entry.segment.id),
    decision.value,
    undefined,
    true
  )
  assert.equal(entries(state).length, pending.length - 1)
  assert.equal(state.edits[entry.segment.id], entry.original)
})
