import type { Content, DeckData, DeckState, TargetBlock } from '../model'
import { translationService } from './translation'
import { createFileReview, validFileReview } from '../review/model'

type EditedBlock = Pick<TargetBlock, 'id' | 'enContent' | 'caption' | 'mermaidCode'>
interface SlideDraft {
  index: number
  vlm: boolean
  notes?: string
  decisions: { id: string; status: 'inserted' | 'dismissed' }[]
  edits: EditedBlock[]
}

function storageKey(id: string) {
  return 'workbench-slides:draft:v1:' + id
}

// Remember the version this tab opened so an older tab cannot silently replace newer edits.
const lastRead = new Map<string, string | null>()

function matchesContent(source: Content, value: unknown): boolean {
  if (typeof source === 'string') return typeof value === 'string'
  return (
    Array.isArray(value) &&
    source.length === value.length &&
    source.every((item, i) => matchesContent(item, value[i]))
  )
}

export async function readDraft(deck: DeckData): Promise<DeckState | undefined> {
  const raw = localStorage.getItem(storageKey(deck.id))
  lastRead.delete(deck.id)
  if (raw === null) {
    lastRead.set(deck.id, null)
    return
  }
  const record = JSON.parse(raw)
  // v1 drafts stored the slide list directly, before translator feedback was supported.
  const legacy = Array.isArray(record)
  const drafts: SlideDraft[] = legacy ? record : record?.slides
  const review = legacy ? createFileReview() : record?.review
  if (!validFileReview(review)) throw new Error('Invalid translation review data.')
  if (!Array.isArray(drafts) || drafts.length !== deck.slides.length) {
    throw new Error('This draft does not match the deck.')
  }
  const selected = drafts.filter((d) => d.vlm).map((d) => d.index)
  const base = await translationService.translateDeck(deck.id, selected)
  const slides = base.map((slide, i) => {
    const draft = drafts[i]
    if (slide.index !== draft.index) throw new Error('This draft does not match the slide.')
    for (const decision of draft.decisions) {
      if (decision.status !== 'inserted' && decision.status !== 'dismissed')
        throw new Error('Invalid review decision.')
      slide = translationService.resolve(slide, decision.id, decision.status)
    }
    slide.targetBlocks = slide.targetBlocks.map((block) => {
      const edit = draft.edits.find((e) => e.id === block.id)
      if (!edit) return block
      if (!matchesContent(block.enContent, edit.enContent))
        throw new Error('Invalid block content.')
      return {
        ...block,
        enContent: edit.enContent,
        caption: typeof edit.caption === 'string' ? edit.caption : block.caption,
        mermaidCode: typeof edit.mermaidCode === 'string' ? edit.mermaidCode : block.mermaidCode,
        isEdited: true,
      }
    })
    if (typeof draft.notes === 'string') {
      slide.speakerNotes.en = draft.notes
      slide.notesEdited = true
    }
    return slide
  })
  lastRead.set(deck.id, raw)
  return { ...deck, slides, review }
}

export function writeDraft(deck: DeckState): 'saved' | 'conflict' {
  const draft: SlideDraft[] = deck.slides.map((slide) => ({
    index: slide.index,
    vlm: slide.vlmApplied,
    notes: slide.notesEdited ? slide.speakerNotes.en : undefined,
    decisions: slide.dropAlerts.flatMap((alert) =>
      alert.status === 'unresolved' ? [] : [{ id: alert.id, status: alert.status }]
    ),
    edits: slide.targetBlocks
      .filter((block) => block.isEdited)
      .map(({ id, enContent, caption, mermaidCode }) => ({ id, enContent, caption, mermaidCode })),
  }))
  const key = storageKey(deck.id)
  const next = JSON.stringify({ slides: draft, review: deck.review })
  const current = localStorage.getItem(key)
  if (current !== next) {
    if (current !== null && !lastRead.has(deck.id))
      throw new Error('Could not read the saved draft.')
    if (current !== (lastRead.get(deck.id) ?? null)) return 'conflict'
    localStorage.setItem(key, next)
  }
  lastRead.set(deck.id, next)
  return 'saved'
}
