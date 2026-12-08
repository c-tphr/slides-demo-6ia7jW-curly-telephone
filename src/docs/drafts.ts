import type { DocState, DocumentData, DocEdits, DocOptions } from './model'
import { defaultReviewer } from './review'
import { buildState, collectEdits } from './services'

const observed = new Map<string, string | null>()
const key = (id: string) => 'workbench-docs:draft:v1:' + id

interface Draft {
  options: DocOptions
  edits: DocEdits
  reviewer?: DocState['reviewer']
  dismissedAlerts: string[]
}
function validReview(item: { enText: string; review?: import('./model').SegmentReview }) {
  const review = item.review
  if (review === undefined) return true
  if (!review || typeof review !== 'object') return false
  if (
    review.runs !== undefined &&
    (!Array.isArray(review.runs) ||
      !review.runs.every(
        (r) =>
          r &&
          typeof r.text === 'string' &&
          (r.kind === 'text' ||
            (['inserted', 'deleted'].includes(r.kind) &&
              typeof r.revisionId === 'string' &&
              typeof r.author === 'string' &&
              typeof r.timestamp === 'string'))
      ) ||
      review.runs
        .filter((r) => r.kind !== 'deleted')
        .map((r) => r.text)
        .join('') !== item.enText)
  )
    return false
  return (
    review.comments === undefined ||
    (Array.isArray(review.comments) &&
      review.comments.every(
        (c) =>
          c &&
          [c.id, c.blockId, c.targetId, c.quote, c.author, c.timestamp, c.text].every(
            (v) => typeof v === 'string'
          ) &&
          (c.offset === undefined || (Number.isInteger(c.offset) && c.offset >= 0))
      ))
  )
}
export function readDocDraft(doc: DocumentData): DocState | undefined {
  const raw = localStorage.getItem(key(doc.id))
  if (raw === null) {
    observed.set(doc.id, null)
    return
  }
  const draft: Draft = JSON.parse(raw)
  if (
    !draft?.edits?.blocks ||
    !draft.edits.comments ||
    !Array.isArray(draft.dismissedAlerts) ||
    !Array.isArray(draft.options?.vlmPages) ||
    !Array.isArray(draft.options.includedSectionIds) ||
    typeof draft.options.pageRange !== 'string' ||
    !['flag', 'final'].includes(draft.options.trackChangesMode) ||
    typeof draft.options.stripRunningHeadersFooters !== 'boolean'
  )
    throw new Error('Invalid document draft.')
  for (const b of Object.values(draft.edits.blocks)) {
    if (
      !Array.isArray(b.targetSentences) ||
      !b.targetSentences.every(
        (s) =>
          typeof s.enText === 'string' &&
          typeof s.id === 'string' &&
          Array.isArray(s.sourceSentenceIds)
      ) ||
      (b.tableRows &&
        !b.tableRows.every(
          (r) =>
            Array.isArray(r.cells) &&
            r.cells.every((c) => typeof c.enText === 'string' && typeof c.zhText === 'string')
        ))
    )
      throw new Error('Invalid document edits.')
  }
  for (const group of Object.values(draft.edits.reviewed ?? {})) {
    if (
      !group ||
      !Array.isArray(group.sentences) ||
      !Array.isArray(group.cells) ||
      !group.sentences.every(
        (s) =>
          s &&
          typeof s.id === 'string' &&
          typeof s.enText === 'string' &&
          Array.isArray(s.sourceSentenceIds) &&
          validReview(s)
      ) ||
      !group.cells.every(
        (c) =>
          c &&
          typeof c.id === 'string' &&
          typeof c.enText === 'string' &&
          typeof c.zhText === 'string' &&
          validReview(c)
      )
    )
      throw new Error('Invalid reviewer feedback.')
  }
  if (Object.values(draft.edits.comments).some((v) => typeof v !== 'string'))
    throw new Error('Invalid comment edits.')
  const reviewer = draft.reviewer ?? defaultReviewer
  if (
    typeof reviewer.author !== 'string' ||
    !reviewer.author.trim() ||
    typeof reviewer.tracking !== 'boolean'
  )
    throw new Error('Invalid reviewer settings.')
  const state = buildState(doc, draft.options, draft.edits, draft.dismissedAlerts, reviewer)
  observed.set(doc.id, raw)
  return state
}
export function writeDocDraft(state: DocState): 'saved' | 'conflict' {
  const raw = localStorage.getItem(key(state.id))
  const next = JSON.stringify({
    options: state.options,
    reviewer: state.reviewer,
    edits: collectEdits(state),
    dismissedAlerts: state.dismissedAlerts,
  })
  if (raw !== next) {
    if (raw !== (observed.get(state.id) ?? null)) return 'conflict'
    localStorage.setItem(key(state.id), next)
  }
  observed.set(state.id, next)
  return 'saved'
}
