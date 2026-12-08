import { useState } from 'react'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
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
          {anchor && <blockquote>{anchor.quote || 'Empty translation'}</blockquote>}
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
            {shown.map((e) => (
              <li key={e.id}>
                <header>
                  <strong>
                    {e.kind === 'comment' ? 'Reviewer comment' : 'Tracked English edit'}
                  </strong>
                  <span>
                    {e.author} · {new Date(e.timestamp).toLocaleDateString()}
                  </span>
                </header>
                <button className="doc-review-anchor" onClick={() => jump(e)}>
                  <Icon name="file" size={14} />
                  Page {e.page} · {e.section}
                  <Icon name="right" size={13} />
                </button>
                {e.kind === 'comment' ? (
                  <>
                    <blockquote>{e.quote || 'Empty translation'}</blockquote>
                    <p>{e.text}</p>
                  </>
                ) : (
                  <>
                    <dl>
                      {e.before && (
                        <>
                          <dt>Removed</dt>
                          <dd>
                            <del>{e.before}</del>
                          </dd>
                        </>
                      )}
                      {e.after && (
                        <>
                          <dt>Added</dt>
                          <dd>
                            <ins>{e.after}</ins>
                          </dd>
                        </>
                      )}
                    </dl>
                    <div className="doc-tools">
                      <button className="button compact" onClick={() => decide(e, true)}>
                        Accept change
                      </button>
                      <button className="button compact" onClick={() => decide(e, false)}>
                        Reject change
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ol>
        </div>
      </Dialog>
    </div>
  )
}
