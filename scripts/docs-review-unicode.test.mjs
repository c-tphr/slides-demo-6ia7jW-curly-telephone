import assert from 'node:assert/strict'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const bundle = await build({
  entryPoints: [fileURLToPath(new URL('../src/docs/review.ts', import.meta.url))],
  bundle: true,
  write: false,
  format: 'esm',
  platform: 'node',
})
const { editReviewedItem } = await import(
  'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].text).toString('base64')
)
test('Word revision runs retain whole code points for shared surrogate halves', () => {
  const stamp = { revisionId: 'r1', author: 'Reviewer', timestamp: '2026-12-08T00:00:00Z' }
  for (const [from, to] of [
    ['👍', '👎'],
    ['𠀀', '𠀁'],
    ['𠀀', '𡀀'],
  ]) {
    const before = 'Assessment ' + from + ' approved.'
    const after = 'Assessment ' + to + ' approved.'
    const item = editReviewedItem({ id: 'cell', zhText: '评价', enText: before }, after, stamp)
    const runs = item.review.runs
    for (const { text } of runs) assert.equal(Buffer.from(text, 'utf8').toString('utf8'), text)
    assert.equal(
      runs
        .filter((r) => r.kind !== 'deleted')
        .map((r) => r.text)
        .join(''),
      after
    )
    assert.equal(
      runs
        .filter((r) => r.kind !== 'inserted')
        .map((r) => r.text)
        .join(''),
      before
    )
    assert.deepEqual(
      runs.filter((r) => r.kind !== 'text').map((r) => r.text),
      [from, to]
    )
  }
})
