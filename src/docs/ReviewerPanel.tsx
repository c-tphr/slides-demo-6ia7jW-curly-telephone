import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { FeedbackCard } from '../review/ReviewDialogs'
import { SegmentContext } from '../review/SegmentContext'
import { contextForTargets } from './reviewContext'
import { segmentsOf } from './services'
import type { DocState } from './model'
import type { ReviewEntry } from './review'

export type CommentAnchor = { blockId: string; targetId: string; quote: string; offset?: number }
export function ReviewerCommentDialog({
  state,
  page,
  initial,
  save,
  close,
}: {
  state: DocState
  page: number
  initial: CommentAnchor | null
  save: (anchor: CommentAnchor, text: string, author: string) => void
  close: () => void
}) {
  const choices = state.blocks
    .filter((b) => !b.dismissed && b.pageNumber === page)
    .flatMap(segmentsOf)
  const [id, setId] = useState(initial?.targetId ?? choices[0]?.id ?? '')
  const [body, setBody] = useState(''),
    [author, setAuthor] = useState(state.reviewer.author)
  const item = choices.find((s) => s.id === id)
  const block = state.blocks.find((b) => b.id === item?.blockId)
  const context = block ? contextForTargets(block, [id]) : null
  const anchor =
    initial?.targetId === id
      ? initial
      : item
        ? { blockId: item.blockId, targetId: item.id, quote: item.en, offset: 0 }
        : null
  return (
    <Dialog title="Add reviewer comment" onClose={close}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (anchor && body.trim() && author.trim()) save(anchor, body.trim(), author.trim())
        }}
      >
        <div className="doc-review-form">
          <label>
            English text · Page {page}
            <select aria-label="Comment anchor" value={id} onChange={(e) => setId(e.target.value)}>
              {choices.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.en.slice(0, 100) || 'Empty translation'}
                </option>
              ))}
            </select>
          </label>
          {context && <SegmentContext {...context} />}
          {anchor?.quote && anchor.quote !== context?.target && (
            <blockquote aria-label="Quoted English text">{anchor.quote}</blockquote>
          )}
          <label>
            Reviewer name
            <input
              maxLength={90}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              required
            />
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
          <button type="button" className="button" onClick={close}>
            Cancel
          </button>
          <button className="button primary" disabled={!anchor || !author.trim() || !body.trim()}>
            Save comment
          </button>
        </div>
      </form>
    </Dialog>
  )
}
export function ReviewerPanel({
  state,
  entries,
  filterId,
  close,
  rename,
  jump,
  decide,
}: {
  state: DocState
  entries: ReviewEntry[]
  filterId: string
  close: () => void
  rename: (name: string) => void
  jump: (entry: ReviewEntry) => void
  decide: (entry: ReviewEntry, accept: boolean) => void
}) {
  const [author, setAuthor] = useState(state.reviewer.author),
    [scope, setScope] = useState(filterId ? 'selected' : 'all')
  const blocks = new Map(state.blocks.map((block) => [block.id, block]))
  const shown = entries.filter((e) =>
    scope === 'selected'
      ? e.targetIds.includes(filterId)
      : scope === 'comments'
        ? e.kind === 'comment'
        : scope === 'changes'
          ? e.kind === 'revision'
          : true
  )
  return (
    <div className="doc-drawer doc-review-drawer">
      <Dialog wide title="Translation review" onClose={close}>
        <div className="doc-review-form doc-review-inbox">
          <label>
            Reviewer name
            <input
              maxLength={90}
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              onBlur={() => {
                if (author.trim()) rename(author.trim())
                else setAuthor(state.reviewer.author)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
              }}
            />
          </label>
          <label>
            Show feedback
            <select value={scope} onChange={(e) => setScope(e.target.value)}>
              <option value="all">All translation feedback ({entries.length})</option>
              <option value="comments">Reviewer comments</option>
              <option value="changes">Tracked English edits</option>
              {filterId && <option value="selected">Selected English text</option>}
            </select>
          </label>
          {!shown.length && (
            <p className="doc-review-empty">
              {scope === 'all' && !entries.length
                ? 'Select English text and choose Add comment, or turn on Track my edits before revising the translation.'
                : 'No feedback in this view.'}
            </p>
          )}
          <ol className="doc-review-list">
            {shown.map((e) => {
              const block = blocks.get(e.blockId)
              if (!block) return null
              return (
                <FeedbackCard
                  key={e.id}
                  kind={e.kind}
                  author={e.author}
                  timestamp={e.timestamp}
                  location={'Page ' + e.page + ' · ' + e.section}
                  {...contextForTargets(block, e.targetIds)}
                  text={e.text}
                  quote={e.quote}
                  before={e.before}
                  after={e.after}
                  onJump={() => jump(e)}
                  onDecide={(accept) => decide(e, accept)}
                />
              )
            })}
          </ol>
        </div>
      </Dialog>
    </div>
  )
}
