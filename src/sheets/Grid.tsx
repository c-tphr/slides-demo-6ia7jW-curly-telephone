import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { Icon } from '../components/Icon'
import type { Alert, Chart, GridCell, SheetData, WorkbookState } from './model'
import { colLetter } from './model'
import { chartText, hasVision, position, rateNote, targetText, visibleCells } from './services'
import { chartSvg } from './charts'
import { Editable } from './Editing'
import { chartReviewId } from './review'

interface PaneProps {
  state: WorkbookState
  sheet: SheetData
  original: boolean
  scrollRef: RefObject<HTMLDivElement>
  onScroll: (el: HTMLDivElement) => void
  alerts: Alert[]
  selected: string
  focusCell: (id: string) => void
  hover: (id: string) => void
  highlights: Set<string>
  reviewJump?: { id: string; anchorId: string }
  onStart: (id: string) => void
  onInput: (c: GridCell, v: string) => void
  onFinish: (c: GridCell, before: string, after: string) => void
  onCancel: () => void
  onChart: (ch: Chart, field: string, v: string) => void
  chartFinish: (before: string, after: string) => void
  onResolve: (a: Alert, dismiss?: boolean) => void
  onVision: () => void
}
function ChartRegion({ ch, props: p }: { ch: Chart; props: PaneProps }) {
  const { state: st, original, sheet: s } = p
  const [peek, setPeek] = useState(false),
    [editing, setEditing] = useState<{
      field: string
      before: string
      left: number
      top: number
    } | null>(null)
  const root = useRef<HTMLDivElement>(null),
    input = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    if (editing) {
      input.current?.focus()
      input.current?.select()
    }
  }, [editing?.field])
  const source = original || peek || !hasVision(st, s)
  const svg = useMemo(
    () => chartSvg(st, ch, source, !source),
    [st.chartEdits, st.options.convertRmbToUsd, ch, source]
  )
  useLayoutEffect(() => {
    if (p.reviewJump?.anchorId === ch.sourceRegionId) setPeek(false)
  }, [p.reviewJump, ch.sourceRegionId])

  function editLabel(node: EventTarget | null) {
    if (!(node instanceof Element) || source) return
    const item = node.closest('[data-field]')
    const field = item?.getAttribute('data-field')
    if (!field || !root.current || !item) return
    const box = root.current.getBoundingClientRect(),
      label = item.getBoundingClientRect()
    p.focusCell(ch.sourceRegionId)
    p.onStart(chartReviewId(ch, field))
    setEditing({
      field,
      before: chartText(st, ch, field),
      left: Math.min(Math.max(0, label.left - box.left - 4), Math.max(0, box.width - 220)),
      top: Math.max(0, label.top - box.top - 7),
    })
  }
  return (
    <section
      data-region={ch.sourceRegionId}
      className={'sheet-chart' + (p.highlights.has(ch.sourceRegionId) ? ' paired' : '')}
      onMouseEnter={() => p.hover(ch.sourceRegionId)}
      onMouseLeave={() => p.hover('')}
    >
      <div className="sheet-chart-bar">
        <span>
          <Icon name="layers" size={13} />
          {source
            ? 'Original chart'
            : ch.strategy === 'text_summary'
              ? 'Chart summary'
              : 'Translated chart'}
          {!source && Object.keys(st.chartEdits).some((key) => key.startsWith(ch.id + '.')) && (
            <small className="sheet-badge">Edited</small>
          )}
        </span>
        {!original &&
          (hasVision(st, s) ? (
            <button aria-pressed={peek} onClick={() => setPeek(!peek)}>
              <Icon name="eye" size={13} />
              {peek ? 'Show translation' : 'Peek Original'}
            </button>
          ) : (
            <button onClick={p.onVision}>
              <Icon name="focus" size={13} />
              Run SI Vision
            </button>
          ))}
      </div>
      {ch.strategy === 'text_summary' && !source ? (
        <div className="sheet-summary">
          {['title', ...ch.summary!.map((_, i) => 'summary' + i)].map((f) => (
            <div className={'summary-' + f} key={f}>
              <Editable
                value={chartText(st, ch, f)}
                label={'Edit chart ' + f}
                reviewId={chartReviewId(ch, f)}
                edited={Object.hasOwn(st.chartEdits, ch.id + '.' + f)}
                onStart={() => {
                  p.focusCell(ch.sourceRegionId)
                  p.onStart(chartReviewId(ch, f))
                }}
                onInput={(v) => p.onChart(ch, f, v)}
                onFinish={p.chartFinish}
                onCancel={p.onCancel}
              />
            </div>
          ))}
        </div>
      ) : (
        <div ref={root} className="sheet-chart-art">
          <div
            onClick={(e) => editLabel(e.target)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                editLabel(e.target)
              }
            }}
            dangerouslySetInnerHTML={{ __html: svg }}
          />
          {editing && (
            <input
              aria-label={'Edit chart ' + editing.field}
              data-review-id={chartReviewId(ch, editing.field)}
              ref={input}
              className="chart-inline-input"
              style={{ left: editing.left, top: editing.top }}
              value={chartText(st, ch, editing.field)}
              onChange={(e) => p.onChart(ch, editing.field, e.target.value)}
              onBlur={() => {
                p.chartFinish(editing.before, chartText(st, ch, editing.field))
                setEditing(null)
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.currentTarget.blur()
                if (e.key === 'Escape') {
                  p.onCancel()
                  setEditing(null)
                }
              }}
            />
          )}
        </div>
      )}
    </section>
  )
}
export function GridPane(p: PaneProps) {
  const { state: st, sheet: s, original } = p
  const plain = !original && s.kind === 'form' && !hasVision(st, s)
  const cells = visibleCells(s, st.options.includeHiddenRows)
  const cols = s.colWidths
    .map((_, i) => i)
    .filter((i) => st.options.includeHiddenRows || !s.hiddenCols.includes(i))
  const maxRow = Math.max(...cells.map((c) => c.row + (c.rowSpan ?? 1)))
  const rows = Array.from({ length: maxRow }, (_, i) => i).filter(
    (i) => st.options.includeHiddenRows || !s.hiddenRows.includes(i)
  )
  const alertMap = new Map<string, Alert[]>()
  p.alerts.forEach((a) =>
    a.cellIds.forEach((id) => alertMap.set(id, [...(alertMap.get(id) ?? []), a]))
  )
  return (
    <section
      className="sheet-pane"
      aria-label={original ? 'Chinese source pane' : 'English target pane'}
    >
      <header className="sheet-pane-head">
        <strong>
          <Icon name={original ? 'lock' : 'edit'} size={15} />
          {original ? 'Chinese source' : 'English target'}
        </strong>
        <span>
          {original ? (
            'Read-only'
          ) : st.options.convertRmbToUsd ? (
            <abbr title={rateNote}>USD · converted</abbr>
          ) : (
            'Click text to edit'
          )}
        </span>
      </header>
      <div
        className="sheet-viewport"
        aria-label={original ? 'Chinese sheet viewport' : 'English sheet viewport'}
        ref={p.scrollRef}
        onScroll={(e) => p.onScroll(e.currentTarget)}
        tabIndex={0}
      >
        <div
          className="sheet-grid-inner"
          style={{ width: 36 + cols.reduce((n, c) => n + s.colWidths[c], 0) }}
        >
          <table
            className="sheet-table"
            lang={original ? 'zh-CN' : 'en'}
            aria-label={original ? s.nameZh : s.nameEn}
          >
            <colgroup>
              <col style={{ width: 36 }} />
              {cols.map((col) => (
                <col key={col} style={{ width: s.colWidths[col] }} />
              ))}
            </colgroup>
            <thead>
              <tr>
                <th className="sheet-corner" aria-label="Row and column coordinates" />
                {cols.map((c) => (
                  <th key={c} className={c < s.freezeCols ? 'frozen-col' : ''}>
                    {colLetter(c)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row} data-grid-row={row}>
                  <th scope="row" className={'row-no' + (row < s.freezeRows ? ' frozen-row' : '')}>
                    {row + 1}
                  </th>
                  {cells
                    .filter((c) => c.row === row)
                    .sort((a, b) => position(a, plain).col - position(b, plain).col)
                    .map((c) => {
                      const at = position(c, plain),
                        warnings = alertMap.get(c.id) ?? [],
                        omitted = warnings.find((a) => a.kind === 'omitted')
                      const issue = !original && warnings.length > 0
                      const comment = s.comments.some((n) => n.cellId === c.id),
                        locked = !!(st.options.convertRmbToUsd && c.scale)
                      const edited = !original && Object.hasOwn(st.edits, c.id)
                      const classes = [
                        'sheet-cell',
                        'role-' + (c.role ?? 'data'),
                        'fill-' + c.fill,
                        at.col < s.freezeCols ? 'frozen-col' : '',
                        c.row < s.freezeRows ? 'frozen-row' : '',
                        issue ? 'has-warning' : '',
                        p.highlights.has(c.id) ? 'paired' : '',
                        comment ? 'has-comment' : '',
                        !original && st.review?.segments[c.id] ? 'has-review' : '',
                        c.numeric !== undefined ? 'numeric' : '',
                        edited ? 'edited-cell' : '',
                        plain && c.plainCol !== undefined ? 'plain-form-cell' : '',
                      ].join(' ')
                      return (
                        <td
                          key={c.id}
                          data-cell-id={c.id}
                          data-review-id={original ? undefined : c.id}
                          data-source-cell-id={c.sourceCellId}
                          data-coord={c.coord}
                          className={classes}
                          rowSpan={c.rowSpan}
                          colSpan={at.span}
                          onMouseEnter={() => p.hover(c.id)}
                          onMouseLeave={() => p.hover('')}
                          onClick={() => p.focusCell(c.id)}
                          title={comment ? 'Cell ' + c.coord + ' · Has a comment' : undefined}
                        >
                          <div className="sheet-cell-content">
                            {original ? (
                              <span>{c.zhText}</span>
                            ) : omitted && !edited ? (
                              <div className="sheet-ghost">
                                <span lang="zh-CN">{c.zhText}</span>
                                <button onClick={() => p.onResolve(omitted)}>
                                  Insert &amp; Translate
                                </button>
                                <button onClick={() => p.onResolve(omitted, true)}>
                                  Dismiss as Decorative
                                </button>
                              </div>
                            ) : locked ? (
                              <span
                                className="sheet-locked"
                                title={
                                  rateNote +
                                  ' Source unit: ' +
                                  (c.scale === 'wan_yuan' ? '万元 (10,000 CNY)' : '元 (CNY)')
                                }
                              >
                                <Icon name="lock" size={10} />
                                {targetText(st, c)}
                              </span>
                            ) : (
                              <Editable
                                label={'Edit ' + c.coord}
                                reviewId={c.id}
                                value={targetText(st, c)}
                                edited={edited}
                                onStart={() => {
                                  p.focusCell(c.id)
                                  p.onStart(c.id)
                                }}
                                onInput={(v) => p.onInput(c, v)}
                                onFinish={(before, after) => p.onFinish(c, before, after)}
                                onCancel={p.onCancel}
                              />
                            )}
                            {at.col === 0 && s.hiddenRows.includes(row) && (
                              <small className="sheet-hidden-tag">Hidden in source</small>
                            )}
                          </div>
                        </td>
                      )
                    })}
                </tr>
              ))}
            </tbody>
          </table>
          {s.charts.map((ch) => (
            <ChartRegion ch={ch} props={p} key={ch.id} />
          ))}
        </div>
      </div>
    </section>
  )
}
