import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({
  server: { middlewareMode: true, watch: null, hmr: false, ws: false },
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
})
after(() => server.close())
const {
  createFileReview,
  editFileReview,
  addComment,
  decideFeedback,
  feedbackFor,
  formatFeedback,
  validFileReview,
} = await server.ssrLoadModule('/src/review/model.ts')

test('pending suggestions use the current full translation and retain intervening untracked edits', () => {
  const passage = {
    id: 'title',
    location: 'Slide 2 · Title',
    source: '年度审核',
    target: '2026 annual examination',
  }
  let file = addComment(
    createFileReview(),
    passage,
    'Follow the glossary.',
    'Mei',
    'examination',
    12
  )
  file = editFileReview({ ...file, tracking: true }, passage, '2026 annual review')
  const revised = { ...passage, target: '2026 annual review' }
  file = editFileReview({ ...file, tracking: false }, revised, 'Draft: 2026 annual review')
  const current = { ...passage, target: 'Draft: 2026 annual review' }
  const entries = feedbackFor(JSON.parse(JSON.stringify(file)), [current])
  const suggestion = entries.find((e) => e.kind === 'revision')
  assert.equal(entries.length, 2)
  assert.equal(suggestion.original, 'Draft: 2026 annual examination')
  assert.equal(suggestion.proposed, current.target)
  assert.ok(formatFeedback(suggestion).includes(passage.source))
  assert.ok(formatFeedback(entries.find((e) => e.kind === 'comment')).includes(current.target))
  const rejected = decideFeedback(file, suggestion, false)
  assert.equal(rejected.value, suggestion.original)
  assert.deepEqual(
    feedbackFor(rejected.file, [{ ...current, target: rejected.value }]).map((e) => e.kind),
    ['comment']
  )
  assert.ok(validFileReview(rejected.file))
})

test('currency display changes preserve the pending suggestion in its editable units', () => {
  const cell = {
    id: 'A1',
    location: 'Budget · A1',
    source: '收入（万元）',
    target: 'Revenue (CNY 10,000)',
  }
  const file = editFileReview(
    { ...createFileReview(), tracking: true },
    cell,
    'Sales revenue (CNY 10,000)'
  )
  const converted = {
    ...cell,
    reviewText: 'Sales revenue (CNY 10,000)',
    target: 'Sales revenue (USD)',
  }
  const [entry] = feedbackFor(file, [converted])
  assert.equal(entry.original, cell.target)
  assert.equal(entry.segment.target, converted.target)
  assert.equal(decideFeedback(file, entry, false).value, cell.target)
  assert.ok(formatFeedback(entry).includes(converted.target))
  assert.ok(formatFeedback(entry).includes(converted.reviewText))
})
