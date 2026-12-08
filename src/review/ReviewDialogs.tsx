import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { SegmentContext } from './SegmentContext'
import type { FeedbackEntry, ReviewSegment } from './model'

export interface QuoteSelection {
  id: string
  text: string
  offset: number
}

interface CardProps {
  kind: 'comment' | 'revision'
  author: string
  timestamp: string
  location: string
  source: string
  target: string
  text?: string
  quote?: string
  before?: string
  after?: string
  onJump: () => void
  onDecide?: (accept: boolean) => void
}
export function FeedbackCard(p: CardProps) {
  return (
    <li>
      <header>
        <strong>{p.kind === 'comment' ? 'Reviewer comment' : 'Tracked English edit'}</strong>
        <span>
          {p.author} · {new Date(p.timestamp).toLocaleDateString()}
        </span>
      </header>
      <button type="button" className="doc-review-anchor" onClick={p.onJump}>
        <Icon name="file" size={14} />
        {p.location}
        <Icon name="right" size={13} />
      </button>
      {p.kind === 'comment' ? (
        <>
          <p className="review-comment-text">{p.text}</p>
          {p.quote && p.quote !== p.target && (
            <blockquote aria-label="Quoted English text">{p.quote}</blockquote>
          )}
        </>
      ) : (
        <dl className="doc-review-diff">
          {p.before && (
            <>
              <dt>Removed</dt>
              <dd>
                <del>{p.before}</del>
              </dd>
            </>
          )}
          {p.after && (
            <>
              <dt>Added</dt>
              <dd>
                <ins>{p.after}</ins>
              </dd>
            </>
          )}
        </dl>
      )}
      <SegmentContext source={p.source} target={p.target} />
      {p.kind === 'revision' && p.onDecide && (
        <div className="review-decisions">
          <button className="button compact" onClick={() => p.onDecide!(true)}>
            Accept change
          </button>
          <button className="button compact" onClick={() => p.onDecide!(false)}>
            Reject change
          </button>
        </div>
      )}
    </li>
  )
}

export function ReviewPanel({
  author,
  entries,
  activeId,
  onClose,
  onName,
  onJump,
  onDecide,
}: {
  author: string
  entries: FeedbackEntry[]
  activeId?: string
  onClose: () => void
  onName: (name: string) => void
  onJump: (segment: ReviewSegment) => void
  onDecide: (e: FeedbackEntry, accept: boolean) => void
}) {
  const [name, setName] = useState(author),
    [filter, setFilter] = useState('all')
  const shown = entries.filter(
    (e) =>
      filter === 'all' || filter === e.kind || (filter === 'selected' && e.segment.id === activeId)
  )
  return (
    <div className="doc-review-drawer">
      <Dialog wide title="Translation review" onClose={onClose}>
        <div className="doc-review-form doc-review-inbox">
          <label>
            Reviewer name
            <input
              value={name}
              maxLength={90}
              onChange={(e) => setName(e.target.value)}
              onBlur={() => {
                const value = name.trim()
                if (value && value !== author) onName(value)
                setName(value || author)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
          </label>
          <label>
            Show feedback
            <select value={filter} onChange={(e) => setFilter(e.target.value)}>
              <option value="all">All translation feedback ({entries.length})</option>
              <option value="comment">Reviewer comments</option>
              <option value="revision">Tracked English edits</option>
              {activeId && <option value="selected">Selected English text</option>}
            </select>
          </label>
          {!shown.length && (
            <p className="doc-review-empty">
              {entries.length
                ? 'No feedback in this view.'
                : 'Choose Add comment to leave feedback, or turn on Track my edits before revising the English translation.'}
            </p>
          )}
          <ol className="doc-review-list">
            {shown.map((e) => (
              <FeedbackCard
                key={e.segment.id + '-' + e.id}
                {...e}
                location={e.segment.location}
                source={e.segment.source}
                target={e.segment.target}
                onJump={() => {
                  onClose()
                  onJump(e.segment)
                }}
                onDecide={(accept) => onDecide(e, accept)}
              />
            ))}
          </ol>
        </div>
      </Dialog>
    </div>
  )
}

export function CommentComposer({
  choices,
  initialId,
  selection,
  author,
  onClose,
  onSave,
}: {
  choices: ReviewSegment[]
  initialId?: string
  selection: QuoteSelection | null
  author: string
  onClose: () => void
  onSave: (s: ReviewSegment, text: string, author: string, quote: string, offset: number) => void
}) {
  const [id, setId] = useState(initialId ?? choices[0]?.id),
    [name, setName] = useState(author),
    [body, setBody] = useState('')
  const segment = choices.find((s) => s.id === id) ?? choices[0]
  const selected = selection && selection.id === segment?.id ? selection : null
  return (
    <Dialog title="Add reviewer comment" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (segment && body.trim() && name.trim())
            onSave(
              segment,
              body.trim(),
              name.trim(),
              selected?.text ?? segment.target,
              selected?.offset ?? 0
            )
        }}
      >
        <div className="doc-review-form">
          <label>
            English segment
            <select
              aria-label="Comment anchor"
              value={segment?.id ?? ''}
              onChange={(e) => setId(e.target.value)}
            >
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.location} · {s.target.slice(0, 90)}
                </option>
              ))}
            </select>
          </label>
          {segment && <SegmentContext source={segment.source} target={segment.target} />}
          {selected && selected.text !== segment.target && (
            <blockquote aria-label="Quoted English text">{selected.text}</blockquote>
          )}
          <label>
            Reviewer name
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={90} required />
          </label>
          <label>
            Reviewer comment
            <textarea
              autoFocus
              rows={4}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              required
            />
          </label>
        </div>
        <div className="dialog-actions">
          <button type="button" className="button" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" disabled={!segment || !body.trim() || !name.trim()}>
            Save comment
          </button>
        </div>
      </form>
    </Dialog>
  )
}
