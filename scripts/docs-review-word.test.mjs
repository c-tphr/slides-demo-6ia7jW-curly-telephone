import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createServer } from 'vite'

// Use the ZIP and XML readers already vendored with the Word writer.
const load = createRequire(import.meta.resolve('docx'))
const JSZip = load('jszip')
const { xml2js } = load('xml-js')

test('Word anchors footnote feedback to its reference and keeps the edits inside the footnote', async () => {
  const server = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    const { documents } = await server.ssrLoadModule('/src/docs/fixtures.ts')
    const { initialOptions, docTranslationService } =
      await server.ssrLoadModule('/src/docs/services.ts')
    const { addReviewerComment, editReviewedItem } =
      await server.ssrLoadModule('/src/docs/review.ts')
    const { toDocx } = await server.ssrLoadModule('/src/docs/export.ts')
    const doc = documents[0]
    let state = docTranslationService.translateDocument(doc.id, {
      ...initialOptions(doc),
      pageRange: '1',
    })
    const note = state.blocks.find((b) => b.footnoteIndex === 1)
    const original = note.targetSentences[0]
    const author = 'Senior translator'
    note.targetSentences[0] = editReviewedItem(original, 'Revised footnote.', {
      revisionId: 'test-edit',
      author,
      timestamp: '2026-12-08T00:00:00Z',
    })
    state = addReviewerComment(
      state,
      note.id,
      original.id,
      'Revised',
      'Verify the citation.',
      author,
      0
    )
    const blob = await toDocx(state, { includeComments: false })
    const zip = await JSZip.loadAsync(await blob.arrayBuffer())
    const part = async (name) => await zip.file('word/' + name + '.xml').async('string')
    const document = await part('document')
    const notes = await part('footnotes')
    const comments = xml2js(await part('comments'), { compact: true })['w:comments']['w:comment']
    assert.equal(comments._attributes['w:author'], author)
    assert.equal(comments['w:p']['w:r']['w:t']._text, 'Verify the citation.')
    const id = comments._attributes['w:id']
    const anchor = document
      .split('<w:commentRangeStart w:id="' + id + '"/>')[1]
      ?.split('<w:commentRangeEnd w:id="' + id + '"/>')[0]
    assert.ok(anchor && anchor.includes('<w:footnoteReference w:id="1"/>'))
    assert.doesNotMatch(notes, /<w:comment(?:RangeStart|RangeEnd|Reference)\b/)
    assert.match(notes, /<w:ins\b[^>]*w:author="Senior translator"/)
    assert.match(notes, /<w:del\b[^>]*w:author="Senior translator"/)
  } finally {
    await server.close()
  }
})
