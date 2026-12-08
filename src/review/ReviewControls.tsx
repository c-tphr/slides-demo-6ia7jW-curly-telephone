import { useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { Switch } from '../components/Triage'
import {
  addComment,
  decideFeedback,
  feedbackFor,
  type FileReview,
  type ReviewSegment,
} from './model'
import { ReviewPanel, CommentComposer, type QuoteSelection } from './ReviewDialogs'

function selectedQuote(): QuoteSelection | null {
  const field = document.activeElement
  if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
    const id = field.closest<HTMLElement>('[data-review-id]')?.dataset.reviewId
    const start = field.selectionStart,
      end = field.selectionEnd
    if (id && start !== null && end !== null && start < end)
      return { id, text: field.value.slice(start, end), offset: start }
  }
  const selection = window.getSelection()
  if (!selection?.rangeCount || selection.isCollapsed) return null
  const range = selection.getRangeAt(0),
    node = range.startContainer
  const element = node.nodeType === Node.ELEMENT_NODE ? (node as Element) : node.parentElement
  const target = element?.closest<HTMLElement>('[data-review-id]')
  if (!target?.dataset.reviewId || !target.contains(range.endContainer)) return null
  const before = range.cloneRange()
  before.selectNodeContents(target)
  before.setEnd(range.startContainer, range.startOffset)
  return { id: target.dataset.reviewId, text: range.toString(), offset: before.toString().length }
}

export function ReviewControls({
  review,
  segments,
  choices = segments,
  activeId,
  onChange,
  onJump,
  onDecide,
}: {
  review: FileReview
  segments: ReviewSegment[]
  choices?: ReviewSegment[]
  activeId?: string | null
  onChange: (file: FileReview) => void
  onJump: (s: ReviewSegment) => void
  onDecide: (s: ReviewSegment, value: string, review: FileReview) => void
}) {
  const [dialog, setDialog] = useState<'panel' | 'comment' | null>(null)
  const capture = useRef<QuoteSelection | null>(null)
  const entries = useMemo(() => feedbackFor(review, segments), [review, segments])
  return (
    <div
      className="translation-review-controls"
      role="group"
      aria-label="Translation review controls"
    >
      <button type="button" className="button compact" onClick={() => setDialog('panel')}>
        <Icon name="notes" size={14} />
        Translation review
        {entries.length > 0 && <span className="doc-feedback-count">{entries.length}</span>}
      </button>
      <Switch
        label="Track my edits"
        on={review.tracking}
        onClick={() => onChange({ ...review, tracking: !review.tracking })}
      >
        Track my edits
      </Switch>
      <button
        type="button"
        className="button compact"
        disabled={!choices.length}
        onPointerDown={() => {
          capture.current = selectedQuote()
        }}
        onClick={(e) => {
          if (e.detail === 0) capture.current = selectedQuote()
          setDialog('comment')
        }}
      >
        <Icon name="comment" size={14} />
        Add comment
      </button>
      {dialog === 'comment' && (
        <CommentComposer
          choices={choices}
          initialId={capture.current?.id ?? activeId ?? undefined}
          selection={capture.current}
          author={review.author}
          onClose={() => setDialog(null)}
          onSave={(s, text, name, quote, offset) => {
            onChange(addComment(review, s, text, name, quote, offset))
            setDialog(null)
          }}
        />
      )}
      {dialog === 'panel' && (
        <ReviewPanel
          entries={entries}
          activeId={activeId ?? undefined}
          author={review.author}
          onClose={() => setDialog(null)}
          onName={(author) => onChange({ ...review, author })}
          onJump={onJump}
          onDecide={(e, accept) => {
            const { file, value } = decideFeedback(review, e, accept)
            onDecide(e.segment, value, file)
          }}
        />
      )}
    </div>
  )
}
