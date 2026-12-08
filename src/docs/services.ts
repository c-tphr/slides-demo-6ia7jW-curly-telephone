import { documents } from './fixtures'
import { issuesFor } from './qa'
import {
  collectReviewedBlock,
  defaultReviewer,
  editReviewedItem,
  mergeReview,
  newRevision,
  restoreReviewedBlock,
  splitReview,
  type RevisionStamp,
} from './review'
import type {
  DocBlock,
  DocEdits,
  DocOptions,
  DocState,
  DocumentData,
  LiveBlock,
  TargetSentence,
  TableCell,
  ReviewerSettings,
} from './model'

export const docIngestionService = {
  loadDocument(source: string | File): DocumentData {
    if (typeof source !== 'string') {
      const extension = source.name.split('.').pop()?.toLowerCase()
      if (extension !== 'pdf' && extension !== 'docx')
        throw new Error('Choose a .docx or .pdf document.')
      return (
        documents.find((d) => d.filename === source.name) ??
        documents.find((d) => d.format === extension)!
      )
    }
    const doc = documents.find((d) => d.id.toLowerCase() === source.trim().toLowerCase())
    if (!doc)
      throw new Error('No document matches this source ID. Choose a sample ID or check the UUID.')
    return doc
  },
}

export function initialOptions(doc: DocumentData): DocOptions {
  return {
    includedSectionIds: doc.sections.map((s) => s.id),
    pageRange: 'All',
    vlmPages: [],
    trackChangesMode: 'final',
    stripRunningHeadersFooters: true,
  }
}

export function parsePageRange(text: string, count: number): number[] {
  if (text.trim().toLowerCase() === 'all') return Array.from({ length: count }, (_, i) => i + 1)
  const pages = new Set<number>()
  for (const part of text.split(',')) {
    const match = /^\s*(\d+)\s*(?:[-–]\s*(\d+))?\s*$/.exec(part)
    if (!match) return []
    const start = Number(match[1]),
      end = Number(match[2] ?? match[1])
    if (start < 1 || end > count || start > end) return []
    for (let i = start; i <= end; i++) pages.add(i)
  }
  return [...pages].sort((a, b) => a - b)
}

export function scopedPages(doc: DocumentData, options: DocOptions) {
  return parsePageRange(options.pageRange, doc.pageCount).filter((n) =>
    doc.blocks.some((b) => b.pageNumber === n && options.includedSectionIds.includes(b.sectionId))
  )
}

function variantKey(b: DocBlock, o: DocOptions) {
  const vision = !!b.targetSentencesVlm && o.vlmPages.includes(b.pageNumber)
  const flags =
    b.sourceSentences.some((s) => s.revisionTag === 'deleted') && o.trackChangesMode === 'flag'
  return b.id + (vision ? '/vision' : '') + (flags ? '/flags' : '')
}

// Keep user changes even when their section or processing variant is temporarily hidden.
export function collectEdits(state: DocState): DocEdits {
  const edits: DocEdits = {
    blocks: { ...state.archivedEdits.blocks },
    comments: { ...state.archivedEdits.comments },
    reviewed: { ...state.archivedEdits.reviewed },
  }
  for (const b of state.blocks) {
    const reviewed = collectReviewedBlock(b, edits.reviewed![b.id])
    if (reviewed) edits.reviewed![b.id] = reviewed
    else delete edits.reviewed![b.id]
    if (
      b.dismissed ||
      b.targetSentences.some((s) => s.isEdited) ||
      b.tableRows?.some((r) => r.cells.some((c) => c.isEdited))
    ) {
      edits.blocks[variantKey(b, state.options)] = {
        targetSentences: b.targetSentences,
        tableRows: b.tableRows,
        dismissed: b.dismissed,
      }
    }
  }
  for (const c of state.comments) if (c.isEdited) edits.comments[c.id] = c.enText
  return edits
}

export function buildState(
  doc: DocumentData,
  options: DocOptions,
  archivedEdits: DocEdits,
  dismissedAlerts: string[],
  reviewer: ReviewerSettings = defaultReviewer
): DocState {
  const pages = scopedPages(doc, options)
  if (!pages.length)
    throw new Error('Select a section and a page range with at least one page in common.')
  const blocks: LiveBlock[] = []
  for (const b of doc.blocks) {
    if (!pages.includes(b.pageNumber) || !options.includedSectionIds.includes(b.sectionId)) continue
    if (b.isRunningHeaderFooter && options.stripRunningHeadersFooters) continue
    const flagged = options.trackChangesMode === 'flag'
    const sourceSentences = b.sourceSentences.filter((s) => flagged || s.revisionTag !== 'deleted')
    if (!sourceSentences.length && b.sourceSentences.length && !b.tableRows) continue
    const vision = options.vlmPages.includes(b.pageNumber)
    const targets = (vision ? b.targetSentencesVlm : undefined) ?? b.targetSentencesDefault
    const available = new Set(sourceSentences.map((s) => s.id))
    const targetSentences = targets.filter(
      (s) => !s.sourceSentenceIds.length || s.sourceSentenceIds.some((id) => available.has(id))
    )
    const degraded =
      doc.format === 'pdf' &&
      doc.vlmRecommendedPages.includes(b.pageNumber) &&
      !vision &&
      ['callout_sidebar', 'visual_summary', 'official_seal'].includes(b.type)
    blocks.push(
      restoreReviewedBlock(
        {
          ...b,
          ...archivedEdits.blocks[variantKey(b, options)],
          sourceSentences,
          targetSentences:
            archivedEdits.blocks[variantKey(b, options)]?.targetSentences ?? targetSentences,
          targetType: degraded ? 'paragraph' : b.type,
        },
        archivedEdits.reviewed?.[b.id]
      )
    )
  }
  const availableBlocks = new Set(blocks.map((b) => b.id))
  const comments = doc.comments
    .filter((c) => availableBlocks.has(c.blockId))
    .map((c) => {
      const edited = Object.hasOwn(archivedEdits.comments, c.id)
      const anchor = blocks
        .find((b) => b.id === c.blockId)
        ?.targetSentences.find((s) => s.commentIds?.includes(c.id))
      return {
        ...c,
        targetSentenceId: anchor?.id ?? c.targetSentenceId,
        enText: edited ? archivedEdits.comments[c.id] : c.enText,
        isEdited: edited,
      }
    })
  const state = {
    ...doc,
    options,
    blocks,
    pages,
    archivedEdits,
    reviewer,
    dismissedAlerts,
    comments,
    sections: doc.sections.filter((s) => blocks.some((b) => b.sectionId === s.id)),
  }
  return { ...state, qaAlerts: issuesFor(state) }
}

export const docTranslationService = {
  translateDocument(id: string, options: DocOptions, previous?: DocState) {
    const doc = docIngestionService.loadDocument(id)
    return buildState(
      doc,
      options,
      previous ? collectEdits(previous) : { blocks: {}, comments: {} },
      previous?.dismissedAlerts ?? [],
      previous?.reviewer ?? defaultReviewer
    )
  },
}

export function targetPageBlocks(state: DocState, page: number): LiveBlock[] {
  const blocks = state.blocks.filter((b) => b.pageNumber === page && !b.dismissed)
  if (state.format !== 'pdf' || state.options.vlmPages.includes(page)) return blocks
  const positions = blocks.map((b, i) => ({ b, order: b.baselineOrder ?? i }))
  return positions.sort((a, b) => a.order - b.order).map((x) => x.b)
}

export interface Segment {
  id: string
  blockId: string
  sectionId: string
  zh: string
  en: string
  edited?: boolean
  sourceIds: string[]
}
export function segmentsOf(b: LiveBlock): Segment[] {
  const base = { blockId: b.id, sectionId: b.sectionId }
  return [
    ...b.targetSentences.map((s) => ({
      ...base,
      id: s.id,
      en: s.enText,
      zh: b.sourceSentences
        .filter((z) => s.sourceSentenceIds.includes(z.id))
        .map((z) => z.zhText)
        .join(''),
      edited: s.isEdited,
      sourceIds: s.sourceSentenceIds,
    })),
    ...(b.tableRows ?? []).flatMap((r) =>
      r.cells.map((c) => ({
        ...base,
        id: c.id,
        en: c.enText,
        zh: c.zhText,
        edited: c.isEdited,
        sourceIds: [c.id],
      }))
    ),
  ]
}
export function replaceSegments(
  state: DocState,
  ids: Set<string>,
  value: string,
  session?: RevisionStamp
): DocState {
  const stamp = state.reviewer.tracking
    ? (session ?? newRevision(state.reviewer.author))
    : undefined
  function edit<T extends TargetSentence | TableCell>(s: T) {
    // Batch edits have a distinct native revision at each affected occurrence.
    return ids.has(s.id)
      ? editReviewedItem(
          s,
          value,
          stamp && ids.size > 1 ? { ...stamp, revisionId: crypto.randomUUID() } : stamp
        )
      : s
  }
  return {
    ...state,
    blocks: state.blocks.map((b) => ({
      ...b,
      targetSentences: b.targetSentences.map(edit),
      tableRows: b.tableRows?.map((row) => ({ ...row, cells: row.cells.map(edit) })),
    })),
  }
}
export function identicalMatches(state: DocState, segment: Segment, before: string) {
  return state.blocks
    .filter((b) => !b.dismissed)
    .flatMap(segmentsOf)
    .filter(
      (s) =>
        s.id !== segment.id &&
        s.zh === segment.zh &&
        s.en === before &&
        !s.edited &&
        // Two pieces split from the same source are not independent occurrences.
        !s.sourceIds.some((id) => segment.sourceIds.includes(id))
    )
}

export type Boundary = 'left' | 'right' | 'split'
export function changeBoundary(
  state: DocState,
  blockId: string,
  id: string,
  operation: Boundary,
  offset: number
) {
  const block = state.blocks.find((b) => b.id === blockId)
  if (!block) return
  const sentences = block.targetSentences.slice(),
    at = sentences.findIndex((s) => s.id === id)
  const s = sentences[at]
  if (!s) return
  let focusId = id
  if (operation === 'split') {
    if (!Number.isInteger(offset) || offset <= 0 || offset >= s.enText.length) return
    const nextUnit = s.enText.charCodeAt(offset)
    if (nextUnit >= 0xdc00 && nextUnit <= 0xdfff) return
    const first = s.enText.slice(0, offset),
      rest = s.enText.slice(offset)
    const left = s.review?.runs ? first : first.trimEnd(),
      right = s.review?.runs ? rest : rest.trimStart()
    const joinBefore = first.slice(left.length) + rest.slice(0, rest.length - right.length)
    if (!left.trim() || !right.trim()) return
    const second: TargetSentence = {
      ...s,
      joinBefore,
      id: s.id + '-' + crypto.randomUUID(),
      enText: right,
      commentIds: [],
      isEdited: true,
    }
    const [leftReview, rightReview] = splitReview(s, left, joinBefore, second)
    sentences.splice(
      at,
      1,
      { ...s, enText: left, footnoteRefs: [], isEdited: true, review: leftReview },
      { ...second, review: rightReview }
    )
    focusId = second.id
  } else {
    const start = operation === 'left' ? at - 1 : at
    const a = sentences[start],
      b = sentences[start + 1]
    if (!a || !b) return
    const merged = {
      ...a,
      review: mergeReview(a, b),
      enText: a.enText + (b.joinBefore ?? ' ') + b.enText,
      sourceSentenceIds: [...new Set([...a.sourceSentenceIds, ...b.sourceSentenceIds])],
      commentIds: [
        ...new Set([
          ...(a.commentIds ?? []),
          ...(b.commentIds ?? []),
          ...state.comments
            .filter((c) => c.targetSentenceId === a.id || c.targetSentenceId === b.id)
            .map((c) => c.id),
        ]),
      ],
      footnoteRefs: [...new Set([...(a.footnoteRefs ?? []), ...(b.footnoteRefs ?? [])])],
      isEdited: true,
    }
    sentences.splice(start, 2, merged)
    focusId = merged.id
  }
  return {
    focusId,
    state: {
      ...state,
      blocks: state.blocks.map((b) =>
        b.id === blockId ? { ...b, targetSentences: sentences } : b
      ),
      comments: state.comments.map((c) => {
        const anchor = sentences.find((s) => s.commentIds?.includes(c.id))
        return c.blockId === blockId && anchor ? { ...c, targetSentenceId: anchor.id } : c
      }),
    },
  }
}
