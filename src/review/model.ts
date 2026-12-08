import {
  decideItemRevision,
  defaultReviewer,
  editReviewedItem,
  newRevision,
  validSegmentReview,
  type ReviewerComment,
  type ReviewerSettings,
  type RevisionStamp,
  type SegmentReview,
} from './edits'

export { newRevision, type RevisionStamp, type SegmentReview }
export interface ReviewSegment {
  id: string
  location: string
  source: string
  target: string
  /** Editable value in original units when the grid shows a converted figure. */
  reviewText?: string
}
export interface FileReview extends ReviewerSettings {
  segments: Record<string, SegmentReview>
}
export interface FeedbackEntry {
  kind: 'comment' | 'revision'
  id: string
  segment: ReviewSegment
  author: string
  timestamp: string
  text: string
  before: string
  after: string
  original: string
  proposed: string
  quote?: string
}

export function createFileReview(): FileReview {
  return { ...defaultReviewer, segments: {} }
}

export function validFileReview(value: unknown): value is FileReview {
  if (!value || typeof value !== 'object') return false
  const data = value as Partial<FileReview>
  return (
    typeof data.author === 'string' &&
    !!data.author.trim() &&
    typeof data.tracking === 'boolean' &&
    !!data.segments &&
    typeof data.segments === 'object' &&
    !Array.isArray(data.segments) &&
    Object.values(data.segments).every((s) => !!s && !Array.isArray(s) && validSegmentReview(s))
  )
}

function storeReview(file: FileReview, id: string, value?: SegmentReview): FileReview {
  const segments = { ...file.segments }
  if (value?.comments?.length || value?.runs?.some((r) => r.kind !== 'text')) segments[id] = value
  else delete segments[id]
  return { ...file, segments }
}

// Layout and display-unit options can change the displayed target independently of an edit.
function currentItem(file: FileReview, segment: ReviewSegment) {
  const review = file.segments[segment.id]
  const saved = review?.runs
    ?.filter((r) => r.kind !== 'deleted')
    .map((r) => r.text)
    .join('')
  const editable = segment.reviewText ?? segment.target
  return editReviewedItem({ enText: saved ?? editable, review }, editable)
}

export function editFileReview(
  file: FileReview,
  segment: ReviewSegment,
  value: string,
  stamp?: RevisionStamp
) {
  if (
    (segment.reviewText ?? segment.target) === value ||
    (!file.tracking && !file.segments[segment.id])
  )
    return file
  const item = editReviewedItem(
    currentItem(file, segment),
    value,
    file.tracking ? (stamp ?? newRevision(file.author)) : undefined
  )
  return storeReview(file, segment.id, item.review)
}

export function addComment(
  file: FileReview,
  segment: ReviewSegment,
  text: string,
  author: string,
  quote = segment.target,
  offset = 0
) {
  const item = currentItem(file, segment)
  const comment: ReviewerComment = {
    id: crypto.randomUUID(),
    blockId: segment.id,
    targetId: segment.id,
    text,
    author,
    timestamp: new Date().toISOString(),
    quote,
    offset,
  }
  return storeReview({ ...file, author }, segment.id, {
    ...item.review,
    comments: [...(item.review?.comments ?? []), comment],
  })
}

export function decideFeedback(file: FileReview, entry: FeedbackEntry, accept: boolean) {
  const item = decideItemRevision(currentItem(file, entry.segment), entry.id, accept)
  return { file: storeReview(file, entry.segment.id, item.review), value: item.enText }
}

export function feedbackFor(file: FileReview, segments: ReviewSegment[]): FeedbackEntry[] {
  const result: FeedbackEntry[] = []
  for (const segment of segments) {
    if (!file.segments[segment.id]) continue
    const item = currentItem(file, segment)
    const review = item.review
    const base = { segment, before: '', after: '', original: item.enText, proposed: item.enText }
    for (const comment of review?.comments ?? []) {
      result.push({
        ...base,
        kind: 'comment',
        id: comment.id,
        author: comment.author,
        timestamp: comment.timestamp,
        text: comment.text,
        quote: comment.quote,
      })
    }
    const revisions = new Map<string, FeedbackEntry>()
    for (const run of review?.runs ?? []) {
      if (run.kind === 'text' || !run.revisionId) continue
      let entry = revisions.get(run.revisionId)
      if (!entry) {
        entry = {
          ...base,
          kind: 'revision',
          id: run.revisionId,
          author: run.author!,
          timestamp: run.timestamp!,
          text: '',
          original: decideItemRevision(item, run.revisionId, false).enText,
        }
        revisions.set(entry.id, entry)
      }
      if (run.kind === 'deleted') entry.before += run.text
      else entry.after += run.text
    }
    result.push(...revisions.values())
  }
  return result.sort((a, b) => b.timestamp.localeCompare(a.timestamp))
}

export function formatFeedback(entry: FeedbackEntry): string {
  const { segment, author, timestamp } = entry
  const heading = entry.kind === 'comment' ? 'Reviewer comment' : 'Suggested edit'
  const lines = [
    heading + ' · ' + author,
    timestamp,
    segment.location,
    'Chinese source: ' + (segment.source || '—'),
  ]
  if (entry.kind === 'comment') {
    lines.push('English translation: ' + (segment.target || '—'))
    if (entry.quote && entry.quote !== segment.target) lines.push('Quoted text: ' + entry.quote)
    lines.push('Comment: ' + entry.text)
  } else {
    if (entry.proposed !== segment.target)
      lines.push('Displayed English: ' + (segment.target || '—'))
    lines.push(
      'Before this edit: ' + (entry.original || '—'),
      'Proposed English: ' + (entry.proposed || '—')
    )
  }
  return lines.join('\n')
}
