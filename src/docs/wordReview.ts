import {
  CommentRangeEnd,
  CommentRangeStart,
  CommentReference,
  FootnoteReferenceRun,
  ImportedXmlComponent,
  Paragraph,
  TextRun,
  type ICommentOptions,
  type XmlComponent,
} from 'docx'
import type { DocState, LiveBlock, ReviewerComment, ReviewRun } from './model'
import type { ExportContent } from './export'
import { reviewForSegment } from './review'

type Revision = 'inserted' | 'deleted'
type CommentAnchor = { id: number; start: number; end: number }

function commentRange(comment: ReviewerComment, currentText: string): [number, number] {
  // A reviewer can select a phrase or attach feedback to the entire sentence/cell.
  // If the quote has since been rewritten, its segment remains the stable anchor.
  if (comment.quote) {
    if (comment.offset !== undefined && currentText.startsWith(comment.quote, comment.offset))
      return [comment.offset, comment.offset + comment.quote.length]
    const start = currentText.indexOf(comment.quote)
    if (start >= 0 && currentText.indexOf(comment.quote, start + 1) < 0)
      return [start, start + comment.quote.length]
  }
  return [0, currentText.length]
}

function textRuns(text: string, deleted: boolean, bold: boolean) {
  return text.split(/\r?\n/).map((line, i) => {
    const options = { bold, break: i ? 1 : undefined }
    if (!deleted) return new TextRun({ ...options, text: line })
    const run = new TextRun(options)
    const value = new ImportedXmlComponent('w:delText', { 'xml:space': 'preserve' })
    value.push(line)
    run.addChildElement(value)
    return run
  })
}

function closeComment(id: number) {
  const ref = new TextRun({ style: 'CommentReference' })
  ref.addChildElement(new CommentReference(id))
  return [new CommentRangeEnd(id), ref]
}

export class WordReview {
  readonly comments: ICommentOptions[] = []
  private readonly footnoteComments = new Map<number, number[]>()
  private revisionId = 0
  private readonly exportTime = new Date().toISOString()

  constructor(
    private state: DocState,
    private content: ExportContent
  ) {}

  footnoteReference(index: number) {
    // Word readers support comment anchors on the body reference. Some cannot
    // open documents with comment range markup in the footnote story itself.
    const ids = this.footnoteComments.get(index) ?? []
    this.footnoteComments.delete(index)
    return [
      ...ids.map((id) => new CommentRangeStart(id)),
      new FootnoteReferenceRun(index),
      ...ids.reverse().flatMap(closeComment),
    ]
  }

  private comment(author: string, timestamp: string, text: string, start: number, end: number) {
    const id = this.comments.length
    this.comments.push({
      id,
      author,
      date: new Date(timestamp),
      children: text.split(/\r?\n/).map((line) => new Paragraph(line)),
    })
    return { id, start, end }
  }

  private revision(kind: Revision, author: string, date: string, children: XmlComponent[]) {
    // Run-level track changes can nest. For example a reviewer may correct a
    // translation of a sentence that was itself inserted in the source file.
    const tag = new ImportedXmlComponent(kind === 'inserted' ? 'w:ins' : 'w:del', {
      'w:id': ++this.revisionId,
      'w:author': author,
      'w:date': date,
    })
    for (const child of children) tag.push(child)
    return tag
  }

  runs(
    block: LiveBlock,
    targetId: string,
    currentText: string,
    sourceRevision?: Revision,
    bold = false
  ) {
    const review = reviewForSegment(this.state, block, targetId)
    const anchors: CommentAnchor[] = []
    for (const c of this.content.comments.get(targetId) ?? []) {
      anchors.push(this.comment(c.author, c.timestamp, c.enText, 0, currentText.length))
    }
    for (const c of review.comments) {
      anchors.push(this.comment(c.author, c.timestamp, c.text, ...commentRange(c, currentText)))
    }

    if (block.targetType === 'footnote' && block.footnoteIndex !== undefined && anchors.length) {
      const index = block.footnoteIndex
      this.footnoteComments.set(index, [
        ...(this.footnoteComments.get(index) ?? []),
        ...anchors.splice(0).map((a) => a.id),
      ])
    }
    const output: XmlComponent[] = []
    const full = anchors.filter((a) => a.start === 0 && a.end === currentText.length)
    const partial = anchors.filter((a) => !full.includes(a))
    const boundaries = [...new Set(partial.flatMap((a) => [a.start, a.end]))].sort((a, b) => a - b)
    const buffer: XmlComponent[] = []
    let boundary = 0
    let position = 0

    function flushBoundary(at: number) {
      for (const a of partial.filter((a) => a.end === at).reverse())
        output.push(...closeComment(a.id))
      for (const a of partial.filter((a) => a.start === at))
        output.push(new CommentRangeStart(a.id))
    }
    const flush = () => {
      if (!buffer.length) return
      const children = buffer.splice(0)
      if (sourceRevision)
        output.push(this.revision(sourceRevision, 'Source document', this.exportTime, children))
      else output.push(...children)
    }
    const append = (r: ReviewRun, value: string) => {
      const children = textRuns(value, sourceRevision === 'deleted' || r.kind === 'deleted', bold)
      if (r.kind === 'text') buffer.push(...children)
      else
        buffer.push(
          this.revision(
            r.kind,
            r.author ?? 'Translation reviewer',
            r.timestamp ?? this.exportTime,
            children
          )
        )
    }
    for (const a of full) output.push(new CommentRangeStart(a.id))
    for (const run of review.runs) {
      if (run.kind === 'deleted') {
        append(run, run.text)
        continue
      }
      const end = position + run.text.length
      let start = position
      while (boundary < boundaries.length && boundaries[boundary] < end) {
        const at = boundaries[boundary++]
        if (at > start) append(run, run.text.slice(start - position, at - position))
        flush()
        flushBoundary(at)
        start = at
      }
      if (start < end) append(run, run.text.slice(start - position))
      position = end
    }
    flush()
    if (boundary < boundaries.length) flushBoundary(boundaries[boundary])
    for (const a of full.reverse()) output.push(...closeComment(a.id))
    return output
  }
}
