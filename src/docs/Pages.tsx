import { Fragment, useState } from 'react'
import type { DocBlock, DocState, DocumentData, LiveBlock, TargetSentence } from './model'
import type { Boundary, Segment } from './services'
import { segmentsOf, targetPageBlocks } from './services'
import type { Issue } from './qa'
import { Icon } from '../components/Icon'
import { blockClass, ListBullet, PageFlow, Visual } from './Paper'
import { Inline, caretOffset } from './Inline'

export interface Selection {
  blockId: string
  ids: string[]
  targetId?: string
}
export interface PageActions {
  active: Selection | null
  hover: Selection | null
  sync: boolean
  fade: boolean
  select: (b: DocBlock, ids: string[], targetId?: string) => void
  setHover: (v: Selection | null) => void
  addComment: (id?: string) => void
  openFeedback: (id: string) => void
  begin: () => void
  edit: (id: string, text: string) => void
  finish: (s: Segment, before: string, after: string) => void
  cancel: () => void
  boundary: (b: LiveBlock, id: string, op: Boundary, offset: number) => void
  jumpNote: (n: number) => void
  issueId: string
  openIssue: (id: string) => void
  resolve: (i: Issue, dismiss?: boolean, custom?: string) => void
}
function QaActions({ issue, a }: { issue: Issue; a: PageActions }) {
  const [custom, setCustom] = useState('')
  const needInput =
    issue.suggestedFix === undefined || (issue.kind === 'omitted_block' && !issue.suggestedFix)
  return (
    <div className="doc-fix">
      <p>
        {issue.kind === 'numbering_or_numeric_mismatch'
          ? 'Source: ' +
            (issue.suggestedFix || 'no number') +
            ' · Target: ' +
            (issue.offendingToken || 'missing number')
          : issue.kind === 'cjk_residue'
            ? issue.offendingToken + (issue.suggestedFix ? ' → ' + issue.suggestedFix : '')
            : issue.zhSnippet}
      </p>
      {needInput && (
        <label>
          English translation <input value={custom} onChange={(e) => setCustom(e.target.value)} />
        </label>
      )}
      <div>
        <button
          type="button"
          disabled={needInput && !custom.trim()}
          onClick={() => a.resolve(issue, false, needInput ? custom : undefined)}
        >
          {issue.kind === 'omitted_block'
            ? 'Insert & Translate'
            : issue.kind === 'cjk_residue'
              ? needInput
                ? 'Replace with English'
                : 'Replace with Suggested English'
              : 'Restore Source Number'}
        </button>
        {issue.kind !== 'numbering_or_numeric_mismatch' && (
          <button onClick={() => a.resolve(issue, true)}>
            {issue.kind === 'omitted_block'
              ? 'Dismiss as Decorative'
              : 'Keep as Intentional Citation'}
          </button>
        )}
      </div>
    </div>
  )
}
function refs(values: number[] | undefined, a: PageActions) {
  return values?.map((n) => (
    <sup key={n}>
      <button
        className="doc-foot-ref"
        aria-label={'Go to footnote ' + n}
        onClick={() => a.jumpNote(n)}
      >
        {n}
      </button>
    </sup>
  ))
}
function revision(tag: string | undefined) {
  return tag ? (
    <small className={'doc-revision rev-' + tag}>
      {tag === 'inserted' ? 'Source insertion' : 'Source deletion'}
    </small>
  ) : null
}

export function DocumentPage({
  state,
  doc,
  page,
  source,
  actions: a,
  issues,
}: {
  state: DocState
  doc: DocumentData
  page: number
  source: boolean
  actions: PageActions
  issues: Issue[]
}) {
  const [peek, setPeek] = useState<string | null>(null)
  const scoped = state.blocks.filter((b) => b.pageNumber === page)
  const sourceBlocks = doc.blocks
    .filter((b) => b.pageNumber === page && state.options.includedSectionIds.includes(b.sectionId))
    .flatMap((b) => {
      const live = scoped.find((x) => x.id === b.id)
      return live
        ? [live]
        : b.isRunningHeaderFooter
          ? [{ ...b, targetType: b.type, targetSentences: [] }]
          : []
    })
  const blocks = source ? sourceBlocks : targetPageBlocks(state, page)
  const focus = a.hover ?? a.active
  function linked(id: string, ids: string[]) {
    return !!(
      a.sync &&
      focus &&
      (focus.targetId === id ||
        ((!focus.targetId || source) && ids.some((z) => focus.ids.includes(z))))
    )
  }
  function render(b: LiveBlock) {
    const type = source ? b.type : b.targetType,
      entries = segmentsOf(b)
    const selected = a.active?.blockId === b.id,
      editing = selected && !!a.active?.targetId
    const dim = a.fade && a.active && !selected && !(a.hover?.blockId === b.id)
    const local = issues.filter((i) => i.blockId === b.id),
      omitted = local.find((i) => i.kind === 'omitted_block' && !i.targetSentenceId)
    const flagMode = state.options.trackChangesMode === 'flag'
    const commentedIds = new Set(
      state.comments.filter((c) => c.blockId === b.id).map((c) => c.targetSentenceId)
    )
    const commentSource = new Set(
      b.targetSentences.filter((s) => commentedIds.has(s.id)).flatMap((s) => s.sourceSentenceIds)
    )
    const isSummary = type === 'visual_summary',
      isVisual = type.startsWith('visual_') || type === 'official_seal'
    const activeIndex = b.targetSentences.findIndex((s) => s.id === a.active?.targetId)
    function sourceSpan(id: string, zh: string, note?: number[], tag?: string) {
      return (
        <Fragment key={id}>
          {flagMode && revision(tag)}
          <span
            role="button"
            tabIndex={0}
            data-source-sentence={id}
            className={
              'doc-source-span' +
              (linked(id, [id]) ? ' doc-linked' : '') +
              (commentSource.has(id) ? ' doc-commented' : '')
            }
            onPointerEnter={() => a.setHover({ blockId: b.id, ids: [id] })}
            onPointerLeave={() => a.setHover(null)}
            onFocus={() => a.select(b, [id])}
            onClick={() => a.select(b, [id])}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                a.select(b, [id])
              }
            }}
          >
            {zh}
          </span>
          {refs(note, a)}
        </Fragment>
      )
    }
    function targetSpan(s: Segment, sentence?: TargetSentence) {
      const item = sentence ?? b.tableRows?.flatMap((r) => r.cells).find((c) => c.id === s.id)
      const reviews = item?.review
      const hasComments = !!reviews?.comments?.length,
        hasChanges = !!reviews?.runs?.some((r) => r.kind !== 'text')
      const qi = local.filter((x) => x.targetSentenceId === s.id)
      const tag = b.sourceSentences.find(
        (z) => s.sourceIds.includes(z.id) && z.revisionTag
      )?.revisionTag
      return (
        <Fragment key={s.id}>
          {flagMode && revision(tag)}
          <span
            className="doc-segment-wrap"
            onPointerEnter={() => a.setHover({ blockId: b.id, ids: s.sourceIds, targetId: s.id })}
            onPointerLeave={() => a.setHover(null)}
          >
            <Inline
              id={s.id}
              value={s.en}
              label={
                'Edit ' +
                (type === 'table' ? 'table cell' : type === 'footnote' ? 'footnote' : 'sentence') +
                ' ' +
                s.id
              }
              classes={
                (linked(s.id, s.sourceIds) ? 'doc-linked ' : '') +
                (commentedIds.has(s.id) ? 'doc-commented ' : '') +
                (hasChanges ? 'reviewer-changed ' : '') +
                (hasComments ? 'reviewer-commented ' : '') +
                (s.edited ? 'doc-edited' : '')
              }
              canMergeLeft={!!sentence && b.targetSentences[0]?.id !== s.id}
              issues={qi}
              onStart={() => {
                a.select(b, s.sourceIds, s.id)
                a.begin()
              }}
              onInput={(v) => a.edit(s.id, v)}
              onFinish={(before, after) => a.finish(s, before, after)}
              onCancel={a.cancel}
              onIssue={a.openIssue}
              onBoundary={sentence ? (op, off) => a.boundary(b, s.id, op, off) : undefined}
            />
          </span>
          {refs(sentence?.footnoteRefs, a)}
          {(hasComments || hasChanges) && (
            <button
              className="doc-feedback-marker"
              aria-label={'Review feedback for ' + (s.en.slice(0, 72) || 'empty English text')}
              onClick={() => a.openFeedback(s.id)}
            >
              <Icon name={hasComments ? 'comment' : 'edit'} size={11} />
            </button>
          )}
        </Fragment>
      )
    }
    function boundary(op: Boundary) {
      const el = document.querySelector<HTMLElement>(
        '[data-target-sentence="' + CSS.escape(a.active!.targetId!) + '"]'
      )
      if (el) {
        const caret = caretOffset(el)
        a.boundary(b, a.active!.targetId!, op, caret >= 0 ? caret : Number(el.dataset.caret ?? -1))
      }
    }
    let content
    if (!source && omitted) {
      content = (
        <details
          className="doc-ghost"
          open={a.issueId === omitted.id || undefined}
          onPointerEnter={() =>
            a.setHover({ blockId: b.id, ids: b.sourceSentences.map((s) => s.id) })
          }
          onPointerLeave={() => a.setHover(null)}
        >
          <summary>
            <Icon name="warn" size={13} /> {omitted.label}
          </summary>
          <QaActions issue={omitted} a={a} />
        </details>
      )
    } else if (type === 'table') {
      content = (
        <table>
          <tbody>
            {b.tableRows?.map((r) => (
              <tr key={r.id}>
                {r.cells.map((c) => {
                  const Tag = r.isHeader ? 'th' : 'td',
                    entry = entries.find((e) => e.id === c.id)!
                  return (
                    <Tag key={c.id}>{source ? sourceSpan(c.id, c.zhText) : targetSpan(entry)}</Tag>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )
    } else {
      const pieces = source
        ? b.sourceSentences.map((s) => sourceSpan(s.id, s.zhText, s.footnoteRefs, s.revisionTag))
        : b.targetSentences.map((s, i) => (
            <Fragment key={s.id}>
              {i > 0 && !isSummary && (s.joinBefore ?? ' ')}
              {isSummary ? (
                <span className="doc-summary-item">{targetSpan(entries[i], s)}</span>
              ) : (
                targetSpan(entries[i], s)
              )}
            </Fragment>
          ))
      content = (
        <>
          {type === 'list_item' && <ListBullet b={b} />}
          {type === 'footnote' && <span className="doc-note-number">{b.footnoteIndex}.</span>}
          {isVisual && b.visualMeta && (source || !isSummary || peek === b.id) && (
            <Visual asset={b.visualMeta.assetSvgKey} seal={type === 'official_seal'} />
          )}
          {isSummary && !source && (
            <header className="doc-summary-head">
              <strong>SI Vision summary</strong>
              <button
                onClick={() => setPeek(peek === b.id ? null : b.id)}
                aria-pressed={peek === b.id}
              >
                <Icon name="eye" size={13} />
                {peek === b.id ? 'Hide original' : 'Peek Original'}
              </button>
            </header>
          )}
          {pieces}
        </>
      )
    }
    return (
      <div
        key={b.id}
        data-block-id={b.id}
        data-section-id={b.sectionId}
        data-page={page}
        className={
          blockClass(b, type) +
          (dim ? ' doc-dim' : '') +
          (selected ? ' doc-active' : '') +
          (a.sync && focus?.blockId === b.id && !focus.ids.length ? ' doc-linked' : '')
        }
        role={type.startsWith('heading_') ? 'heading' : undefined}
        aria-level={type.startsWith('heading_') ? Number(type.slice(-1)) : undefined}
        style={
          type === 'list_item' ? { marginInlineStart: (b.listLevel ?? 0) * 1.35 + 'em' } : undefined
        }
        onClick={(e) => {
          if (
            !(e.target as HTMLElement).closest(
              'button,[role=button],[contenteditable],details,input'
            )
          )
            a.select(
              b,
              b.sourceSentences.map((s) => s.id)
            )
        }}
      >
        {content}
        {!source && editing && (
          <div
            className="doc-micro"
            role="toolbar"
            aria-label="Sentence editing"
            onMouseDown={(e) => e.preventDefault()}
          >
            {activeIndex >= 0 && (
              <>
                <button disabled={activeIndex === 0} onClick={() => boundary('left')}>
                  Merge ←
                </button>
                <button
                  disabled={activeIndex === b.targetSentences.length - 1}
                  onClick={() => boundary('right')}
                >
                  Merge →
                </button>
                <button onClick={() => boundary('split')}>Split at cursor</button>
              </>
            )}
            <button
              onClick={() => a.addComment(a.active?.targetId)}
              aria-label="Comment on this text"
            >
              <Icon name="comment" size={12} /> Comment
            </button>
            {entries.some((e) => e.id === a.active?.targetId && e.edited) && <span>Edited</span>}
          </div>
        )}
        {!source &&
          local
            .filter((i) => i !== omitted)
            .map((i) => (
              <div className="doc-issue" key={i.id}>
                <button
                  className="doc-issue-chip"
                  aria-expanded={a.issueId === i.id}
                  onClick={() => a.openIssue(a.issueId === i.id ? '' : i.id)}
                >
                  <Icon name="warn" size={12} />
                  {i.label}
                </button>
                {a.issueId === i.id && <QaActions issue={i} a={a} />}
              </div>
            ))}
      </div>
    )
  }
  return (
    <section
      data-page-number={page}
      aria-label={(source ? 'Source' : 'Target') + ' page ' + page}
      className="doc-section-page"
    >
      <div className="doc-divider">— Source Page {page} —</div>
      <article className={'doc-paper doc-paper-' + doc.format} lang={source ? 'zh-CN' : 'en'}>
        <PageFlow blocks={blocks} columns={source} render={render} />
      </article>
    </section>
  )
}
