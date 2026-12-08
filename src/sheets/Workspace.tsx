import { ReviewControls } from '../review/ReviewControls'
import {
  createFileReview,
  newRevision,
  type ReviewSegment,
  type RevisionStamp,
} from '../review/model'
import {
  changeReviewedCells,
  chartReviewId,
  noteReviewId,
  sheetReviewSegments,
  storeSheetEnglish,
} from './review'
import { SaveIndicator } from '../components/SaveIndicator'
import type { SaveStatus } from '../useDraftSave'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { Switch } from '../components/Triage'
import { copyMarkdown } from '../services/export'
import { GridPane } from './Grid'
import { Editable } from './Editing'
import { toMarkdown, toXlsx } from './export'
import {
  alertsFor,
  hasVision,
  identicalMatches,
  includedSheets,
  rateNote,
  visibleCells,
} from './services'
import type { Alert, Chart, GridCell, WorkbookState } from './model'

type Propagation = {
  cell: GridCell
  before: string
  after: string
  matches: ReturnType<typeof identicalMatches>
}
type Props = {
  saveStatus: SaveStatus
  retrySave: () => void
  state: WorkbookState
  change: (st: WorkbookState) => void
  back: () => void
  triage: () => void
  toast: (message: string) => void
  suppress: boolean
  setSuppress: (v: boolean) => void
}
export function ReviewWorkspace({
  saveStatus,
  retrySave,
  state: st,
  change,
  back,
  triage,
  toast,
  suppress,
  setSuppress,
}: Props) {
  const sheets = includedSheets(st)
  const [active, setActive] = useState(sheets[0]?.id),
    s = sheets.find((s) => s.id === active) ?? sheets[0]
  const [stacked, setStacked] = useState(() => window.matchMedia('(max-width: 650px)').matches),
    [sync, setSync] = useState(true)
  const [hover, setHover] = useState(''),
    [selected, setSelected] = useState(''),
    [inspect, setInspect] = useState(false)
  const [reviewId, setReviewId] = useState('')
  const [reviewJump, setReviewJump] = useState<{ id: string; anchorId: string }>()
  const revision = useRef<RevisionStamp>()
  const segments = useMemo(() => sheetReviewSegments(st), [st])
  const byId = useMemo(() => new Map(segments.map((item) => [item.id, item])), [segments])
  const [qaOpen, setQaOpen] = useState(false),
    [qaFocus, setQaFocus] = useState(''),
    [downloading, setDownloading] = useState(false)
  const [modal, setModal] = useState<Propagation | null>(null),
    [skip, setSkip] = useState(false)
  const [mode, setMode] = useState('auto'),
    [trayOverride, setTrayOverride] = useState<boolean | null>(null),
    [noteId, setNoteId] = useState('')
  const left = useRef<HTMLDivElement>(null),
    right = useRef<HTMLDivElement>(null),
    lock = useRef<HTMLDivElement | null>(null)
  const beforeEdit = useRef<WorkbookState | null>(null),
    latest = useRef(st),
    history = useRef<WorkbookState[]>([])
  latest.current = st
  const [undoCount, setUndoCount] = useState(0)
  const allAlerts = useMemo(() => alertsFor(st), [st])
  const alerts = allAlerts.filter((a) => a.sheetId === s.id)
  const hasComments = st.book.sheets.some((sheet) => sheet.comments.length)
  const notes = s.comments.filter((n) =>
    visibleCells(s, st.options.includeHiddenRows).some((c) => c.id === n.cellId)
  )
  const note = notes.find((n) => n.cellId === noteId) ?? notes[0]
  const expanded =
    mode === 'hide' ? false : mode === 'show' ? true : (trayOverride ?? !!notes.length)
  const vision = hasVision(st, s)
  const highlights = new Set([
    ...(sync ? [hover, selected] : []),
    ...alerts.filter((a) => a.id === qaFocus).flatMap((a) => a.cellIds),
  ])
  function remember(previous: WorkbookState) {
    history.current = [...history.current.slice(-29), previous]
    setUndoCount(history.current.length)
  }
  function update(next: WorkbookState, undo = true) {
    if (undo) remember(latest.current)
    latest.current = next
    change(next)
  }
  function startEdit(id: string) {
    beforeEdit.current = latest.current
    const review = latest.current.review
    revision.current = review?.tracking ? newRevision(review.author) : undefined
    setReviewId(id)
  }
  function finishEdit(before: string, after: string) {
    if (before !== after && beforeEdit.current) remember(beforeEdit.current)
    beforeEdit.current = null
  }
  function cancelEdit() {
    if (beforeEdit.current) update(beforeEdit.current, false)
    beforeEdit.current = null
  }
  function editSegment(id: string, text: string) {
    const segment = byId.get(id)
    if (segment) update(storeSheetEnglish(latest.current, segment, text, revision.current), false)
  }
  function finishCell(c: GridCell, before: string, after: string) {
    const previous = beforeEdit.current
    finishEdit(before, after)
    if (before === after || !after.trim() || suppress) return
    const matches = identicalMatches(previous ?? latest.current, c, before)
    if (matches.length) {
      setSkip(false)
      setModal({ cell: c, before, after, matches })
    }
  }
  function propagate(apply: boolean) {
    if (!modal) return
    if (apply) {
      const curr = latest.current
      const text = curr.edits[modal.cell.id] ?? modal.after
      update(changeReviewedCells(curr, new Map(modal.matches.map((match) => [match.cell, text]))))
      toast('Applied to ' + modal.matches.length + ' other identical cells.')
    }
    if (skip) setSuppress(true)
    setModal(null)
  }
  function chartInput(ch: Chart, field: string, v: string) {
    editSegment(chartReviewId(ch, field), v)
  }
  function selectCell(id: string) {
    if (byId.has(id)) setReviewId(id)
    setSelected(id)
    setQaFocus('')
    if (s.comments.some((n) => n.cellId === id)) {
      setNoteId(id)
      if (mode === 'auto') setTrayOverride(true)
    }
  }
  function scrollPane(from: HTMLDivElement) {
    const to = from === left.current ? right.current : left.current
    if (!to) return
    if (
      lock.current === from &&
      Math.abs(to.scrollLeft - from.scrollLeft) < 1 &&
      Math.abs(to.scrollTop - from.scrollTop) < 1
    ) {
      lock.current = null
      return
    }
    lock.current = to
    if (to.scrollLeft !== from.scrollLeft) to.scrollLeft = from.scrollLeft
    if (to.scrollTop !== from.scrollTop) to.scrollTop = from.scrollTop
  }
  function reveal(id: string) {
    const vp = right.current
    const el = vp?.querySelector<HTMLElement>(
      '[data-cell-id="' + id + '"],[data-region="' + id + '"]'
    )
    if (!vp || !el) return
    const rect = el.getBoundingClientRect(),
      frame = vp.getBoundingClientRect()
    const lead = vp.querySelector('td.frozen-col')?.getBoundingClientRect().width ?? 0
    if (rect.left < frame.left + lead + 36 || rect.right > frame.right)
      vp.scrollLeft += rect.left - frame.left - lead - 42
    if (rect.top < frame.top + 66 || rect.bottom > frame.bottom)
      vp.scrollTop += rect.top - frame.top - 68
    scrollPane(vp)
    setSelected(id)
  }
  useLayoutEffect(() => {
    // Measure intrinsic cell content, then match the taller source/target row.
    // Observing content also covers loaded fonts, zoom, edits and wrapping.
    const l = left.current,
      r = right.current
    if (!l || !r) return
    let raf = 0
    function align() {
      const a = l!.querySelectorAll<HTMLElement>('tr[data-grid-row],.sheet-chart'),
        b = r!.querySelectorAll<HTMLElement>('tr[data-grid-row],.sheet-chart')
      const heightsA = Array.from(a),
        heightsB = Array.from(b)
      for (const el of [...heightsA, ...heightsB]) el.style.height = ''
      const heights = heightsA.map((el, i) =>
        Math.ceil(
          Math.max(
            el.getBoundingClientRect().height,
            heightsB[i]?.getBoundingClientRect().height ?? 0
          )
        )
      )
      heights.forEach((h, i) => {
        heightsA[i].style.height = h + 'px'
        if (heightsB[i]) heightsB[i].style.height = h + 'px'
      })
    }
    align()
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(align)
    })
    for (const el of [
      l,
      r,
      ...l.querySelectorAll('.sheet-cell-content,.sheet-chart-art,.sheet-summary'),
      ...r.querySelectorAll('.sheet-cell-content,.sheet-chart-art,.sheet-summary'),
    ])
      observer.observe(el)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [s.id, st.options.includeHiddenRows, stacked, vision])
  useLayoutEffect(() => {
    left.current?.scrollTo(0, 0)
    right.current?.scrollTo(0, 0)
  }, [s.id])
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.key.toLowerCase() === 'z' &&
        (e.ctrlKey || e.metaKey) &&
        !(e.target as HTMLElement)?.closest('input,textarea,[contenteditable],dialog')
      ) {
        e.preventDefault()
        undo()
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [])
  function undo() {
    const snapshot = history.current.pop()
    if (snapshot) {
      update(snapshot, false)
      setUndoCount(history.current.length)
      setQaFocus('')
      toast('Undid the last change.')
    }
  }
  function toggleVision() {
    const curr = latest.current,
      ids = curr.options.vlmSheetIds
    update({
      ...curr,
      options: {
        ...curr.options,
        vlmSheetIds: ids.includes(s.id) ? ids.filter((id) => id !== s.id) : [...ids, s.id],
      },
    })
    toast(
      vision
        ? 'Showing the translation without SI Vision.'
        : 'SI Vision completed for ' + s.nameEn + '.'
    )
  }
  function resolve(a: Alert, dismiss = false) {
    const curr = latest.current
    if (a.kind === 'hidden') {
      const hidden = curr.book.sheets.filter((s) => s.hidden).map((s) => s.id)
      const options =
        a.id === 'hidden-sheets'
          ? {
              ...curr.options,
              includeHiddenSheets: true,
              includedSheetIds: [...new Set([...curr.options.includedSheetIds, ...hidden])],
            }
          : { ...curr.options, includeHiddenRows: true }
      update({ ...curr, options })
    } else if (dismiss)
      update({ ...curr, dismissed: [...new Set([...curr.dismissed, ...a.cellIds])] })
    else {
      const cells = s.cells.filter((cell) => a.cellIds.includes(cell.id))
      update(changeReviewedCells(curr, new Map(cells.map((cell) => [cell, a.restore ?? '']))))
    }
    setQaFocus('')
    toast(dismiss ? 'Marked as decorative.' : 'Review issue resolved.')
  }
  function chooseTab(id: string) {
    setActive(id)
    setReviewId('')
    setNoteId('')
    setTrayOverride(null)
    setHover('')
    setSelected('')
    setQaFocus('')
  }
  function jumpToFeedback(item: ReviewSegment) {
    const segment = byId.get(item.id)
    if (!segment) return
    chooseTab(segment.sheetId)
    if (segment.kind === 'note') {
      setNoteId(segment.anchorId)
      setMode('auto')
      setTrayOverride(true)
    }
    setReviewId(segment.id)
    setReviewJump({ id: segment.id, anchorId: segment.anchorId })
  }
  useEffect(() => {
    if (!reviewJump) return
    const frame = requestAnimationFrame(() => {
      reveal(reviewJump.anchorId)
      const selector = '[data-review-id="' + CSS.escape(reviewJump.id) + '"]'
      const el =
        document.querySelector<HTMLElement>(
          '.sheet-workspace ' + selector + '[contenteditable], .sheet-workspace svg ' + selector
        ) ?? document.querySelector<HTMLElement>('.sheet-workspace ' + selector)
      if (el) {
        if (!el.hasAttribute('tabindex') && !el.isContentEditable) el.setAttribute('tabindex', '-1')
        el.scrollIntoView({ block: 'nearest', inline: 'nearest' })
        el.focus({ preventScroll: true })
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [reviewJump])
  async function copy() {
    try {
      await copyMarkdown(toMarkdown(latest.current))
      toast('Clean Markdown copied.')
    } catch (e) {
      toast((e as Error).message)
    }
  }
  async function download() {
    setDownloading(true)
    try {
      const file = await toXlsx(latest.current),
        url = URL.createObjectURL(file),
        a = document.createElement('a')
      a.href = url
      a.download = st.book.titleEn + '.xlsx'
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      toast('Translated workbook downloaded.')
    } catch (e) {
      toast('Workbook export failed. ' + (e as Error).message)
    } finally {
      setDownloading(false)
    }
  }
  const same = modal?.matches.filter((x) => x.sheetId === s.id).length ?? 0
  const pane = {
    state: st,
    sheet: s,
    onScroll: scrollPane,
    alerts,
    selected,
    focusCell: selectCell,
    hover: setHover,
    highlights,
    reviewJump,
    onStart: startEdit,
    onInput: (c: GridCell, v: string) => editSegment(c.id, v),
    onFinish: finishCell,
    onCancel: cancelEdit,
    onChart: chartInput,
    chartFinish: finishEdit,
    onResolve: resolve,
    onVision: toggleVision,
  }
  return (
    <main id="main-content" tabIndex={-1} className="sheet-workspace">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button onClick={back}>Workbook library</button>
        <Icon name="right" size={13} />
        <button onClick={triage}>Sheet triage</button>
        <Icon name="right" size={13} />
        <span>Translation workspace</span>
      </nav>
      <div className="workspace-title">
        <h1>{st.book.titleEn}</h1>
        <div className="workspace-flags">
          <SaveIndicator saveStatus={saveStatus} retrySave={retrySave} />
          {!hasComments && (
            <span className="sheet-badge">
              <Icon name="notes" size={13} />
              No cell comments
            </span>
          )}
        </div>
      </div>
      <div className="sheet-workbar">
        <div className="sheet-tool-group">
          <div className="view-tools" aria-label="Pane layout">
            {['Side-by-side', 'Stacked'].map((v, i) => (
              <button
                key={v}
                className="button compact"
                aria-pressed={stacked === !!i}
                onClick={() => setStacked(!!i)}
              >
                <span className={i ? 'rotated' : ''}>
                  <Icon name="layout" size={14} />
                </span>
                {v}
              </button>
            ))}
          </div>
          <Switch
            label={'Sync Highlighting: ' + (sync ? 'On' : 'Off')}
            on={sync}
            onClick={() => setSync(!sync)}
          >
            Sync highlighting
          </Switch>
          <span title={rateNote}>
            <Switch
              label="RMB → USD"
              on={st.options.convertRmbToUsd}
              onClick={() =>
                update({
                  ...latest.current,
                  options: {
                    ...latest.current.options,
                    convertRmbToUsd: !st.options.convertRmbToUsd,
                  },
                })
              }
            >
              RMB → USD
            </Switch>
          </span>
          <button className="button compact" disabled={!undoCount} onClick={undo}>
            <Icon name="reload" size={13} />
            Undo
          </button>
        </div>
        <ReviewControls
          review={st.review ?? createFileReview()}
          segments={segments}
          choices={segments.filter((segment) => segment.sheetId === s.id)}
          activeId={reviewId}
          onChange={(review) => update({ ...latest.current, review })}
          onJump={jumpToFeedback}
          onDecide={(item, value, review) => {
            const segment = byId.get(item.id)
            if (segment)
              update(
                storeSheetEnglish({ ...latest.current, review }, segment, value, undefined, true)
              )
          }}
        />
        <div className="sheet-tool-group sheet-exports">
          <button className="button compact" onClick={() => void copy()}>
            <Icon name="copy" size={14} />
            Copy Clean Markdown
          </button>
          <button className="button compact" onClick={() => setInspect(true)}>
            <Icon name="code" size={15} />
            Inspect Markdown
          </button>
          <button className="button primary" disabled={downloading} onClick={() => void download()}>
            <Icon name="download" size={15} />
            {downloading ? 'Building workbook…' : 'Download .xlsx'}
          </button>
        </div>
      </div>
      <div className="sheet-tabs" role="tablist" aria-label="Workbook sheets">
        {sheets.map((sh) => (
          <button
            role="tab"
            aria-selected={s.id === sh.id}
            aria-controls="sheet-comparison"
            key={sh.id}
            title={sh.nameZh}
            onClick={() => chooseTab(sh.id)}
            onKeyDown={(e) => {
              const i = sheets.indexOf(sh)
              if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
                e.preventDefault()
                const j = (i + (e.key === 'ArrowLeft' ? -1 : 1) + sheets.length) % sheets.length
                chooseTab(sheets[j].id)
                e.currentTarget.parentElement?.querySelectorAll('button')[j].focus()
              }
            }}
          >
            {allAlerts.some((a) => a.sheetId === sh.id) && (
              <i className="sheet-amber-dot" aria-label="Unresolved checks" />
            )}
            {sh.nameEn}
            {hasVision(st, sh) && (
              <span title="SI Vision applied">
                <Icon name="focus" size={12} />
              </span>
            )}
            {!!sh.comments.length && (
              <span title="Has comments">
                <Icon name="notes" size={12} />
              </span>
            )}
            {sh.hidden && <span className="sheet-badge">Hidden</span>}
          </button>
        ))}
      </div>
      <section id="sheet-comparison" role="tabpanel" aria-label={s.nameEn} className="sheet-stage">
        <div className="sheet-view-head">
          <div>
            <h2>{s.nameEn}</h2>
            <span lang="zh-CN">{s.nameZh}</span>
          </div>
          <div className="sheet-review-tools">
            {s.charts.length > 0 && (
              <button className="button compact" onClick={() => reveal(s.charts[0].sourceRegionId)}>
                <Icon name="layers" size={13} />
                View chart
              </button>
            )}
            <button className="button compact" aria-pressed={vision} onClick={toggleVision}>
              <Icon name="focus" size={13} />
              {vision ? 'SI Vision on' : 'Run SI Vision'}
            </button>
            <button
              className={alerts.length ? 'warning-pill' : 'button compact'}
              aria-expanded={qaOpen}
              onClick={() => setQaOpen(!qaOpen)}
            >
              <Icon name={alerts.length ? 'warn' : 'check'} size={14} />
              {alerts.length} review {alerts.length === 1 ? 'issue' : 'issues'}
              <Icon name="down" size={12} />
            </button>
          </div>
        </div>
        {qaOpen && (
          <div className="sheet-qa-panel">
            {alerts.length === 0 ? (
              <p>All checks passed on this sheet.</p>
            ) : (
              alerts.map((a) => (
                <div className="sheet-qa-row" key={a.id}>
                  <button
                    className="sheet-issue-label"
                    onClick={() => {
                      if (a.cellIds.length) {
                        reveal(a.cellIds[0])
                        setQaFocus(a.id)
                      }
                    }}
                  >
                    <strong>{a.label}</strong>
                    <span>{a.detail}</span>
                  </button>
                  <div>
                    <button onClick={() => resolve(a)}>
                      {a.kind === 'omitted'
                        ? 'Insert & Translate'
                        : a.kind === 'numeric'
                          ? 'Restore Source Value'
                          : a.kind === 'consistency'
                            ? 'Standardize column'
                            : a.id === 'hidden-sheets'
                              ? 'Include hidden sheets'
                              : 'Include hidden rows/columns'}
                    </button>
                    {a.kind === 'omitted' && (
                      <button onClick={() => resolve(a, true)}>Dismiss as Decorative</button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
        {s.kind === 'form' && !vision && (
          <p className="sheet-alert-inline">
            <Icon name="info" size={14} />
            The text-only pass groups labels before values. Run SI Vision to restore the supplier
            form’s field pairings.
          </p>
        )}
        <div className={'sheet-panes' + (stacked ? ' stacked' : '')}>
          <GridPane key={s.id + '-src'} {...pane} original scrollRef={left} />
          <GridPane key={s.id + '-dst'} {...pane} original={false} scrollRef={right} />
        </div>
      </section>
      {hasComments && (
        <section className="notes-tray sheet-comments">
          <header className="notes-head">
            <button
              aria-expanded={expanded}
              onClick={() => {
                setMode('auto')
                setTrayOverride(!expanded)
              }}
            >
              <Icon name="notes" size={15} />
              <strong>Cell Comments</strong>
              <span>
                {notes.length ? notes.length : 'None on this sheet'} ·{' '}
                {expanded ? 'Collapse' : 'Expand'}
              </span>
            </button>
            <select
              aria-label="Cell comments tray mode"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value)
                setTrayOverride(null)
              }}
            >
              <option value="auto">Auto-hide empty</option>
              <option value="show">Always show</option>
              <option value="hide">Always hide</option>
            </select>
          </header>
          {expanded &&
            (note ? (
              <div>
                <div className="sheet-comment-links">
                  {notes.map((n) => (
                    <button
                      key={n.coord}
                      aria-pressed={note.cellId === n.cellId}
                      onClick={() => {
                        setNoteId(n.cellId)
                        setReviewId(noteReviewId(n.cellId))
                        reveal(n.cellId)
                      }}
                    >
                      Cell {n.coord}
                    </button>
                  ))}
                </div>
                <div className="notes-body">
                  <div>
                    <span className="small-label">Chinese comment · Cell {note.coord}</span>
                    <p lang="zh-CN">{note.zhText}</p>
                  </div>
                  <div>
                    <span className="small-label">English comment · Cell {note.coord}</span>
                    <Editable
                      key={note.cellId}
                      label={'Edit comment ' + note.coord}
                      reviewId={noteReviewId(note.cellId)}
                      value={st.commentEdits[note.cellId] ?? note.enText}
                      edited={Object.hasOwn(st.commentEdits, note.cellId)}
                      onStart={() => {
                        startEdit(noteReviewId(note.cellId))
                        reveal(note.cellId)
                      }}
                      onInput={(v) => editSegment(noteReviewId(note.cellId), v)}
                      onFinish={finishEdit}
                      onCancel={cancelEdit}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <p className="sheet-empty-notes">No cell comments on this sheet.</p>
            ))}
        </section>
      )}
      <div className="sheet-export-status">
        <Icon name={allAlerts.length ? 'warn' : 'check'} size={13} />
        {allAlerts.length
          ? allAlerts.length + ' unresolved workbook checks · Export available'
          : 'All workbook checks passed'}
      </div>
      {modal && (
        <Dialog title="Apply to other identical cells?" onClose={() => propagate(false)}>
          <div className="segment-propagate">
            <div className="segment-edit-preview">
              <p lang="zh-CN">{modal.cell.zhText}</p>
              <p>
                “{modal.before}” → <strong>“{modal.after}”</strong>
              </p>
            </div>
            <p>
              Found {modal.matches.length} other identical{' '}
              {modal.matches.length === 1 ? 'cell' : 'cells'} ({same} on this sheet,{' '}
              {modal.matches.length - same} on other sheets).
            </p>
            <label>
              <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
              Don’t ask again for this file
            </label>
          </div>
          <div className="dialog-actions">
            <button className="button" onClick={() => propagate(false)}>
              No, only this cell
            </button>
            <button className="button primary" onClick={() => propagate(true)}>
              Yes, apply to all ({modal.matches.length})
            </button>
          </div>
        </Dialog>
      )}
      {inspect && (
        <div className="sheet-drawer">
          <Dialog title="Inspect Markdown" wide onClose={() => setInspect(false)}>
            <div className="sheet-markdown-tools">
              <span>{sheets.length} translated sheets</span>
              <button className="button" onClick={() => void copy()}>
                <Icon name="copy" size={14} />
                Copy Clean Markdown
              </button>
            </div>
            <pre tabIndex={0}>{toMarkdown(st)}</pre>
          </Dialog>
        </div>
      )}
    </main>
  )
}
