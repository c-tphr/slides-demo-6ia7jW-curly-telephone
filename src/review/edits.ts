export interface ReviewRun {
  text: string
  kind: 'text' | 'inserted' | 'deleted'
  revisionId?: string
  author?: string
  timestamp?: string
}
export interface ReviewerComment {
  id: string
  blockId: string
  targetId: string
  quote: string
  offset?: number
  text: string
  author: string
  timestamp: string
}
export interface SegmentReview {
  runs?: ReviewRun[]
  comments?: ReviewerComment[]
}
export interface ReviewerSettings {
  author: string
  tracking: boolean
}

type Item = { enText: string; review?: SegmentReview; isEdited?: boolean }
export const defaultReviewer: ReviewerSettings = { author: 'Translation reviewer', tracking: false }
export type RevisionStamp = { revisionId: string; author: string; timestamp: string }
export function newRevision(author: string): RevisionStamp {
  return { revisionId: crypto.randomUUID(), author, timestamp: new Date().toISOString() }
}
export function plain(text: string): ReviewRun {
  return { kind: 'text', text }
}
export function runsOf(item: Item) {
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
export function cut(runs: ReviewRun[], offset: number): [ReviewRun[], ReviewRun[]] {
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
export function packed(
  runs: ReviewRun[],
  comments: ReviewerComment[] = []
): SegmentReview | undefined {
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

export function decideItemRevision<T extends Item>(s: T, revisionId: string, accept: boolean): T {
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
}

export function validSegmentReview(review: SegmentReview | undefined, expectedText?: string) {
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
      (expectedText !== undefined &&
        review.runs
          .filter((r) => r.kind !== 'deleted')
          .map((r) => r.text)
          .join('') !== expectedText))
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
