import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('slide feedback follows the exact table cell, note, and diagram through edits and draft restoration', async () => {
  const server = await createServer({
    server: { middlewareMode: true, watch: null, hmr: false, ws: false },
    appType: 'custom',
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = new Map()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
  })
  try {
    const { decks } = await server.ssrLoadModule('/src/data.ts')
    const { translationService } = await server.ssrLoadModule('/src/services/translation.ts')
    const { slideSegments, setSlideText } = await server.ssrLoadModule(
      '/src/services/slideSegments.ts'
    )
    const { readDraft, writeDraft } = await server.ssrLoadModule('/src/services/drafts.ts')
    const { addComment, createFileReview, editFileReview, feedbackFor, decideFeedback } =
      await server.ssrLoadModule('/src/review/model.ts')
    for (const fixture of decks) {
      const deck = {
        ...fixture,
        slides: await translationService.translateDeck(fixture.id, []),
        review: { ...createFileReview(), author: 'Senior translator', tracking: true },
      }
      const segments = slideSegments(deck)
      assert.equal(new Set(segments.map((s) => s.id)).size, segments.length)
      for (const segment of segments) {
        const slide = deck.slides[segment.slide - 1]
        const expectedSource =
          segment.field === 'notes'
            ? slide.speakerNotes.zh
            : segment.sourceShapeIds
                .map((id) => slide.sourceShapes.find((shape) => shape.id === id).zhContent)
                .join('\n')
        assert.equal(segment.source, expectedSource)
        const changed = segment.target + ' revised'
        const edited = setSlideText(slide, segment, changed)
        const updated = slideSegments({
          ...deck,
          slides: deck.slides.map((s) => (s.index === edited.index ? edited : s)),
        })
        assert.deepEqual(
          updated.map((s) => s.target),
          segments.map((s) => (s.id === segment.id ? changed : s.target))
        )
      }
      const candidates = segments.filter(
        (s) => s.column === 1 || s.field === 'diagram' || (s.field === 'notes' && s.source)
      )
      for (const segment of candidates) {
        const offset = segment.target.indexOf(' ') + 1
        deck.review = addComment(
          deck.review,
          segment,
          'Check the source wording.',
          deck.review.author,
          segment.target.slice(offset),
          offset
        )
        const after = segment.target + ' amended'
        deck.review = editFileReview(deck.review, segment, after)
        deck.slides[segment.slide - 1] = setSlideText(
          deck.slides[segment.slide - 1],
          segment,
          after
        )
      }
      assert.equal(writeDraft(deck), 'saved')
      const restored = await readDraft(fixture)
      restored.slides = restored.slides.map((s) => translationService.reprocess(s, true))
      const feedback = feedbackFor(restored.review, slideSegments(restored))
      assert.equal(feedback.length, candidates.length * 2)
      for (const entry of feedback.filter((e) => e.kind === 'revision')) {
        const { value } = decideFeedback(restored.review, entry, false)
        assert.equal(value, segments.find((s) => s.id === entry.segment.id).target)
        assert.equal(entry.proposed, entry.segment.target)
      }
      // Old installations persisted the array directly.
      const key = 'workbench-slides:draft:v1:' + fixture.id
      storage.set(key, JSON.stringify(JSON.parse(storage.get(key)).slides))
      const legacy = await readDraft(fixture)
      assert.deepEqual(legacy.review, createFileReview())
      assert.deepEqual(
        slideSegments(legacy).map((s) => s.target),
        slideSegments(deck).map((s) => s.target)
      )
    }
  } finally {
    await server.close()
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else delete globalThis.localStorage
  }
})
