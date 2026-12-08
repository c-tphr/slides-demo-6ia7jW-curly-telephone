import type {
  DocState,
  LiveBlock,
  ReviewerComment,
  ReviewerSettings,
  ReviewRun,
  SegmentReview,
  ReviewedBlock,
  TableCell,
  TargetSentence,
} from './model'

type Item = TargetSentence | TableCell
export const defaultReviewer: ReviewerSettings = { author: 'Translation reviewer', tracking: false }
export type RevisionStamp = { revisionId: string; author: string; timestamp: string }
export function newRevision(author: string): RevisionStamp {
  return { revisionId: crypto.randomUUID(), author, timestamp: new Date().toISOString() }
}
function plain(text: string): ReviewRun {
  return { kind: 'text', text }
}
function runsOf(item: Item) {
  return item.review?.runs ?? [plain(item.enText)]
}
function currentText(runs: ReviewRun[]) {
  return runs
    .filter((r) => r.kind !== 'deleted')
    .map((r) => r.text)
    .join('')
}
function compact(runs: ReviewRun[]): ReviewRun[] {
  const result: ReviewRun[] = []
  for (const run of runs) {
    if (!run.text) continue
    const last = result.at(-1)
    if (last && last.kind === run.kind && last.revisionId === run.revisionId) last.text += run.text
    else result.push({ ...run })
  }
  return result
}
// Native revisions and clean English share one text stream. Deletions occupy a
// position between visible characters but do not contribute to the caret offset.
function cut(runs: ReviewRun[], offset: number): [ReviewRun[], ReviewRun[]] {
  const left: ReviewRun[] = [],
    right: ReviewRun[] = []
  let position = 0
  for (const run of runs) {
    const end = position + (run.kind === 'deleted' ? 0 : run.text.length)
    if (end <= offset) left.push(run)
    else if (position >= offset) right.push(run)
    else {
      left.push({ ...run, text: run.text.slice(0, offset - position) })
      right.push({ ...run, text: run.text.slice(offset - position) })
    }
    position = end
  }
  return [left, right]
}
function packed(runs: ReviewRun[], comments: ReviewerComment[] = []): SegmentReview | undefined {
  const revisions = runs.some((r) => r.kind !== 'text')
  if (!revisions && !comments.length) return {}
  return {
    runs: revisions ? compact(runs) : undefined,
    comments: comments.length ? comments : undefined,
  }
}
// Range endpoints are DOM-compatible UTF-16 offsets, always between whole code points.
function changedRange(before: string, after: string) {
  let start = 0,
    oldEnd = before.length,
    newEnd = after.length
  while (start < oldEnd && start < newEnd) {
    const oldPoint = before.codePointAt(start)!
    if (oldPoint !== after.codePointAt(start)) break
    start += oldPoint > 0xffff ? 2 : 1
  }
  while (oldEnd > start && newEnd > start) {
    const lastUnit = before.charCodeAt(oldEnd - 1)
    const width = lastUnit >= 0xdc00 && lastUnit <= 0xdfff ? 2 : 1
    if (
      oldEnd - width < start ||
      newEnd - width < start ||
      before.slice(oldEnd - width, oldEnd) !== after.slice(newEnd - width, newEnd)
    )
      break
    oldEnd -= width
    newEnd -= width
  }
  return { start, oldEnd, newEnd }
}
function rebaseComments(
  comments: ReviewerComment[] | undefined,
  start: number,
  oldEnd: number,
  newEnd: number
) {
  return comments?.map((c) => {
    if (c.offset === undefined) return c
    const end = c.offset + c.quote.length
    const offset =
      c.offset >= oldEnd ? c.offset + newEnd - oldEnd : end <= start ? c.offset : undefined
    return { ...c, offset }
  })
}
export function editReviewedItem<T extends Item>(item: T, value: string, stamp?: RevisionStamp): T {
  if (item.enText === value) return item
  if (!stamp && !item.review) return { ...item, enText: value, isEdited: true }
  const { start, oldEnd: a, newEnd: b } = changedRange(item.enText, value)
  const comments = rebaseComments(item.review?.comments, start, a, b)
  const [left, tail] = cut(runsOf(item), start)
  const [removed, right] = cut(tail, a - start)
  const retained = removed.flatMap((r): ReviewRun[] => {
    if (r.kind === 'deleted') return [r]
    if (r.kind === 'text' && stamp) return [{ ...stamp, kind: 'deleted', text: r.text }]
    return []
  })
  const added = value.slice(start, b)
  const insert: ReviewRun = stamp ? { ...stamp, kind: 'inserted', text: added } : plain(added)
  return {
    ...item,
    enText: value,
    isEdited: true,
    review: packed([...left, ...retained, insert, ...right], comments),
  }
}
export function reviewForSegment(
  _state: DocState,
  block: LiveBlock,
  targetId: string
): { comments: ReviewerComment[]; runs: ReviewRun[] } {
  const item =
    block.targetSentences.find((s) => s.id === targetId) ??
    block.tableRows?.flatMap((r) => r.cells).find((c) => c.id === targetId)
  return { comments: item?.review?.comments ?? [], runs: item ? runsOf(item) : [] }
}
export function mapReviewItems(
  state: DocState,
  fn: (item: Item, block: LiveBlock) => Item
): DocState {
  return {
    ...state,
    blocks: state.blocks.map((b) => ({
      ...b,
      targetSentences: b.targetSentences.map((s) => fn(s, b) as TargetSentence),
      tableRows: b.tableRows?.map((r) => ({
        ...r,
        cells: r.cells.map((c) => fn(c, b) as TableCell),
      })),
    })),
  }
}
export function addReviewerComment(
  state: DocState,
  blockId: string,
  targetId: string,
  quote: string,
  text: string,
  author: string,
  offset?: number
): DocState {
  const comment: ReviewerComment = {
    id: crypto.randomUUID(),
    blockId,
    targetId,
    quote,
    text,
    author,
    offset,
    timestamp: new Date().toISOString(),
  }
  return mapReviewItems({ ...state, reviewer: { ...state.reviewer, author } }, (s, b) =>
    b.id === blockId && s.id === targetId
      ? { ...s, review: { ...s.review, comments: [...(s.review?.comments ?? []), comment] } }
      : s
  )
}
export function decideRevision(state: DocState, revisionId: string, accept: boolean): DocState {
  return mapReviewItems(state, (s) => {
    if (!s.review?.runs?.some((r) => r.revisionId === revisionId)) return s
    const runs = s.review.runs.flatMap((r) =>
      r.revisionId !== revisionId ? [r] : (r.kind === 'inserted') === accept ? [plain(r.text)] : []
    )
    const enText = currentText(runs)
    const { start, oldEnd, newEnd } = changedRange(s.enText, enText)
    return {
      ...s,
      enText,
      isEdited: true,
      review: packed(runs, rebaseComments(s.review.comments, start, oldEnd, newEnd)),
    }
  })
}
export function mergeReview(a: TargetSentence, b: TargetSentence): SegmentReview | undefined {
  if (!a.review && !b.review) return
  return packed(
    [...runsOf(a), plain(b.joinBefore ?? ' '), ...runsOf(b)],
    [...(a.review?.comments ?? []), ...(b.review?.comments ?? [])].map((c) => ({
      ...c,
      targetId: a.id,
      offset:
        c.targetId === b.id && c.offset !== undefined
          ? a.enText.length + (b.joinBefore ?? ' ').length + c.offset
          : c.offset,
    }))
  )
}
export function splitReview(
  item: TargetSentence,
  left: string,
  join: string,
  right: TargetSentence
): [SegmentReview | undefined, SegmentReview | undefined] {
  if (!item.review) return [undefined, undefined]
  const [first, rest] = cut(runsOf(item), left.length)
  const [gap, second] = cut(rest, join.length)
  const leftComments: ReviewerComment[] = [],
    rightComments: ReviewerComment[] = []
  for (const c of item.review.comments ?? []) {
    const offset = c.offset ?? item.enText.indexOf(c.quote)
    if (offset >= left.length + join.length)
      rightComments.push({ ...c, targetId: right.id, offset: offset - left.length - join.length })
    else leftComments.push(c)
  }
  // Separators remain structural spacing. Retain zero-width deletions associated with the join.
  return [
    packed([...first, ...gap.filter((r) => r.kind === 'deleted')], leftComments),
    packed(second, rightComments),
  ]
}
export interface ReviewEntry {
  kind: 'comment' | 'revision'
  id: string
  blockId: string
  targetId: string
  page: number
  section: string
  author: string
  timestamp: string
  quote: string
  text?: string
  before: string
  after: string
  targetIds: string[]
}
export function reviewEntries(state: DocState): ReviewEntry[] {
  const comments: ReviewEntry[] = [],
    changes = new Map<string, ReviewEntry>()
  for (const b of state.blocks) {
    if (b.dismissed) continue
    for (const s of [...b.targetSentences, ...(b.tableRows?.flatMap((r) => r.cells) ?? [])]) {
      const base = {
        blockId: b.id,
        targetId: s.id,
        targetIds: [s.id],
        page: b.pageNumber,
        section: state.sections.find((x) => x.id === b.sectionId)?.titleEn ?? '',
      }
      for (const c of s.review?.comments ?? [])
        comments.push({ ...base, ...c, kind: 'comment', before: '', after: '' })
      for (const r of s.review?.runs ?? []) {
        if (r.kind === 'text' || !r.revisionId) continue
        const row = changes.get(r.revisionId) ?? {
          ...base,
          kind: 'revision',
          id: r.revisionId,
          author: r.author!,
          timestamp: r.timestamp!,
          quote: s.enText,
          before: '',
          after: '',
        }
        if (!row.targetIds.includes(s.id)) row.targetIds.push(s.id)
        if (r.kind === 'inserted') row.after += r.text
        else row.before += r.text
        changes.set(r.revisionId, row)
      }
    }
  }
  return [...comments, ...changes.values()].sort((a, b) => b.timestamp.localeCompare(a.timestamp))
}

export function collectReviewedBlock(
  block: LiveBlock,
  previous?: ReviewedBlock
): ReviewedBlock | undefined {
  const sourceIds = new Set(block.sourceSentences.map((s) => s.id))
  const ids = new Set(
    block.targetSentences.filter((s) => s.review).flatMap((s) => s.sourceSentenceIds)
  )
  // Keep both halves of a split together when only one half has feedback.
  const sentences = block.targetSentences.filter(
    (s) => s.review || s.sourceSentenceIds.some((id) => ids.has(id))
  )
  const hidden =
    previous?.sentences.filter((s) => s.sourceSentenceIds.some((id) => !sourceIds.has(id))) ?? []
  const cells = block.tableRows?.flatMap((r) => r.cells).filter((c) => c.review) ?? []
  return sentences.length || hidden.length || cells.length
    ? { sentences: [...sentences, ...hidden], cells }
    : undefined
}

export function restoreReviewedBlock(block: LiveBlock, reviewed?: ReviewedBlock): LiveBlock {
  // The same English item can appear in both processing variants. Only the latest
  // review is authoritative, including a decision to accept or reject its markup.
  const sentences = block.targetSentences.map((s) => ({
    ...s,
    review: undefined as SegmentReview | undefined,
  }))
  const sources = new Set(block.sourceSentences.map((s) => s.id))
  const applicable = (reviewed?.sentences ?? []).filter((s) =>
    s.sourceSentenceIds.every((id) => sources.has(id))
  )
  for (const item of applicable) {
    const at = sentences.findIndex((s) => s.id === item.id)
    if (at >= 0) {
      sentences[at] = item.isEdited
        ? { ...item, review: item.review }
        : { ...sentences[at], review: item.review }
      continue
    }
    const neighbors = sentences.map((s, i) =>
      s.sourceSentenceIds.some((id) => item.sourceSentenceIds.includes(id)) ? i : -1
    )
    const after = Math.max(...neighbors)
    if (after >= 0) sentences.splice(after + 1, 0, { ...item, review: item.review })
    else if (!sentences.length) sentences.push({ ...item, review: item.review })
  }
  const consumed = new Set(applicable.filter((s) => s.isEdited).flatMap((s) => s.sourceSentenceIds))
  const keys = new Set(applicable.map((s) => s.id))
  const cells = new Map(reviewed?.cells.map((c) => [c.id, c]) ?? [])
  return {
    ...block,
    targetSentences: sentences.filter(
      (s) =>
        keys.has(s.id) ||
        !s.sourceSentenceIds.length ||
        s.sourceSentenceIds.some((id) => !consumed.has(id))
    ),
    tableRows: block.tableRows?.map((r) => ({
      ...r,
      cells: r.cells.map((c) => cells.get(c.id) ?? { ...c, review: undefined }),
    })),
  }
}
