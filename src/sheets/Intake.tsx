import { useEffect, useRef, useState } from 'react'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { Switch } from '../components/Triage'
import { workbooks } from './fixtures'
import type { Options, SheetData, WorkbookData } from './model'
import { initialOptions, rateNote, visibleCells, workbookTranslationService } from './services'
import { SheetMiniature } from './Preview'
import { chartSvg } from './charts'

export function SheetLibrary({ open }: { open: (source: string | File) => void }) {
  const [uuid, setUuid] = useState(''),
    [error, setError] = useState(''),
    [drag, setDrag] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  function load(source: string | File) {
    try {
      open(source)
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }
  return (
    <main id="main-content" tabIndex={-1} className="library page-shell sheet-library">
      <div className="library-heading">
        <h1>Workbook library</h1>
        <p>Open a workbook to translate and review its sheets side by side.</p>
      </div>
      <section className="library-section">
        <h2>Recent files</h2>
        <div className="deck-grid">
          {workbooks.map((b) => (
            <button
              className="deck-card"
              key={b.id}
              onClick={() => load(b.id)}
              aria-label={'Open ' + b.titleEn}
            >
              <div className={'file-preview sheet-cover ' + b.sheets[0].kind}>
                <div className="preview-sheet">
                  <SheetMiniature sheet={b.sheets[0]} />
                </div>
              </div>
              <div className="card-detail">
                <h3>{b.titleEn}</h3>
                <p>{b.description}</p>
                <div className="card-meta">
                  <Icon name="grid" size={14} />
                  {b.sheets.length} sheets <Icon name="right" size={15} />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
      <section className="library-section import-section">
        <h2 id="sheet-import-heading" tabIndex={-1}>
          Open a workbook
        </h2>
        <div className="import-grid">
          <div className="import-box">
            <div className="sheet-id-label">
              <h3>
                <label htmlFor="sheet-uuid">Source ID (UUID)</label>
              </h3>
              <select
                aria-label="Select sample ID"
                value=""
                onChange={(e) => {
                  setUuid(e.target.value)
                  setError('')
                }}
              >
                <option value="">Use a sample ID</option>
                {workbooks.map((b) => (
                  <option value={b.id} key={b.id}>
                    {b.shortName}
                  </option>
                ))}
              </select>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                load(uuid)
              }}
            >
              <input
                id="sheet-uuid"
                value={uuid}
                placeholder="Enter source UUID"
                spellCheck={false}
                onChange={(e) => setUuid(e.target.value)}
              />
              <button className="button primary">
                Look up <Icon name="arrow" size={15} />
              </button>
            </form>
          </div>
          <div
            className={'upload-box' + (drag ? ' drag-active' : '')}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              if (e.dataTransfer.files[0]) load(e.dataTransfer.files[0])
            }}
          >
            <span className="upload-icon">
              <Icon name="upload" size={24} />
            </span>
            <div>
              <h3>Drop an Excel workbook</h3>
              <p>
                Drag an .xlsx here or{' '}
                <button className="text-button" onClick={() => picker.current?.click()}>
                  browse files
                </button>
              </p>
              <small>Mock upload opens the budget tracker sample.</small>
            </div>
            <input
              ref={picker}
              hidden
              type="file"
              accept=".xlsx"
              aria-label="Upload Excel workbook"
              onChange={(e) => {
                if (e.target.files?.[0]) load(e.target.files[0])
                e.target.value = ''
              }}
            />
          </div>
        </div>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>
    </main>
  )
}
function Preview({ book, s, onClose }: { book: WorkbookData; s: SheetData; onClose: () => void }) {
  const [zoom, setZoom] = useState(85)
  const cells = visibleCells(s, true),
    state = workbookTranslationService.translateWorkbook(book.id, initialOptions(book))
  const rows = Array.from(
    { length: Math.max(...cells.map((c) => c.row + (c.rowSpan ?? 1))) },
    (_, i) => i
  )
  return (
    <Dialog title={s.nameEn + ' · Source preview'} onClose={onClose} wide>
      <div className="sheet-preview-controls">
        <span lang="zh-CN">{s.nameZh}</span>
        <label>
          Zoom{' '}
          <select value={zoom} onChange={(e) => setZoom(Number(e.target.value))}>
            {[50, 70, 85, 100, 125, 150].map((z) => (
              <option key={z} value={z}>
                {z}%
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="sheet-preview-scroll">
        <div style={{ zoom: zoom / 100, width: s.colWidths.reduce((a, b) => a + b) }}>
          <table className="sheet-table preview-full" lang="zh-CN">
            <colgroup>
              {s.colWidths.map((w, i) => (
                <col key={i} style={{ width: w }} />
              ))}
            </colgroup>
            <tbody>
              {rows.map((r) => (
                <tr key={r}>
                  {cells
                    .filter((c) => c.row === r)
                    .map((c) => (
                      <td
                        key={c.id}
                        className={'sheet-cell role-' + (c.role ?? 'data') + ' fill-' + c.fill}
                        rowSpan={c.rowSpan}
                        colSpan={c.colSpan}
                      >
                        {c.zhText}
                      </td>
                    ))}
                </tr>
              ))}
            </tbody>
          </table>
          {s.charts.map((ch) => (
            <div
              key={ch.id}
              className="sheet-preview-chart"
              dangerouslySetInnerHTML={{ __html: chartSvg(state, ch, true) }}
            />
          ))}
        </div>
      </div>
    </Dialog>
  )
}
export function SheetTriage({
  book,
  options: o,
  update,
  back,
  translate,
}: {
  book: WorkbookData
  options: Options
  update: (o: Options) => void
  back: () => void
  translate: () => void
}) {
  const [preview, setPreview] = useState<SheetData | null>(null)
  const hoverTimer = useRef<number>()
  useEffect(() => () => clearTimeout(hoverTimer.current), [])
  const eligible = book.sheets.filter((s) => !s.hidden || o.includeHiddenSheets)
  const selected = eligible.filter((s) => o.includedSheetIds.includes(s.id))
  const allVision = book.sheets.every((s) => o.vlmSheetIds.includes(s.id))
  const hiddenSheets = book.sheets.filter((s) => s.hidden)
  const hiddenRows = book.sheets.reduce((n, s) => n + s.hiddenRows.length, 0)
  function toggle(key: 'includedSheetIds' | 'vlmSheetIds', id: string) {
    update({ ...o, [key]: o[key].includes(id) ? o[key].filter((s) => s !== id) : [...o[key], id] })
  }
  return (
    <main id="main-content" tabIndex={-1} className="triage page-shell sheet-triage">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button onClick={back}>Workbook library</button>
        <Icon name="right" size={13} />
        <span>Sheet triage</span>
      </nav>
      <div className="page-title">
        <div>
          <h1>{book.titleEn}</h1>
          <p lang="zh-CN">{book.titleZh}</p>
        </div>
        <div className="triage-actions">
          <button className="button primary" disabled={!selected.length} onClick={translate}>
            Translate Workbook <Icon name="arrow" size={15} />
          </button>
          <p className="triage-summary">
            {selected.length} of {book.sheets.length} sheets selected
          </p>
        </div>
      </div>
      <section className="triage-shelf">
        <div className="triage-toolbar">
          <div className="triage-toolbar-heading">
            <h2>
              Source sheets <span>({book.sheets.length})</span>
            </h2>
            <Switch
              label="Apply SI Vision to all sheets"
              on={allVision}
              onClick={() =>
                update({ ...o, vlmSheetIds: allVision ? [] : book.sheets.map((s) => s.id) })
              }
            >
              Apply SI Vision to all sheets
            </Switch>
          </div>
          <p>
            Choose sheets to translate. SI Vision restores complex form layouts and interprets
            embedded charts.
          </p>
        </div>
        <div className="triage-grid">
          {book.sheets.map((s) => (
            <article
              key={s.id}
              className={'triage-card' + (o.vlmSheetIds.includes(s.id) ? ' vision-selected' : '')}
            >
              <button
                className="preview-button"
                aria-label={'Preview ' + s.nameEn}
                onClick={() => {
                  clearTimeout(hoverTimer.current)
                  setPreview(s)
                }}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse')
                    hoverTimer.current = window.setTimeout(() => setPreview(s), 850)
                }}
                onPointerLeave={() => clearTimeout(hoverTimer.current)}
              >
                <SheetMiniature sheet={s} />
                <span className="enlarge">
                  <Icon name="expand" size={14} />
                </span>
              </button>
              <div className="triage-card-body">
                <h3 className="sheet-select">
                  <label>
                    <input
                      type="checkbox"
                      aria-label={'Include ' + s.nameEn}
                      checked={o.includedSheetIds.includes(s.id)}
                      disabled={!!s.hidden && !o.includeHiddenSheets}
                      onChange={() => toggle('includedSheetIds', s.id)}
                    />
                    {s.nameEn}
                  </label>
                </h3>
                <div className="sheet-card-caption">
                  <span lang="zh-CN">{s.nameZh}</span>
                  {s.hidden && <span className="sheet-badge">Hidden tab</span>}
                  {!!s.hiddenRows.length && (
                    <span className="sheet-badge">{s.hiddenRows.length} hidden rows</span>
                  )}
                </div>
                <div className="triage-controls">
                  <Switch
                    label={'SI Vision on ' + s.nameEn}
                    on={o.vlmSheetIds.includes(s.id)}
                    onClick={() => toggle('vlmSheetIds', s.id)}
                  >
                    SI Vision
                  </Switch>
                  {s.recommend && (
                    <span className="recommend" tabIndex={0} aria-describedby={'rec-' + s.id}>
                      <Icon name="focus" size={13} />
                      Recommended for SI Vision
                      <Icon name="info" size={12} />
                      <span id={'rec-' + s.id} role="tooltip">
                        Placeholder: Production will populate recommendations automatically via a
                        multimodal sheet classifier.
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section className="sheet-options">
        <h2>Workbook options</h2>
        <div className="sheet-options-grid">
          <div>
            <Switch
              label="Include hidden sheets"
              on={o.includeHiddenSheets}
              onClick={() =>
                update({
                  ...o,
                  includeHiddenSheets: !o.includeHiddenSheets,
                  includedSheetIds: o.includeHiddenSheets
                    ? o.includedSheetIds.filter((id) => !hiddenSheets.some((s) => s.id === id))
                    : [...new Set([...o.includedSheetIds, ...hiddenSheets.map((s) => s.id)])],
                })
              }
            >
              Include hidden sheets
            </Switch>
            <p>
              {hiddenSheets.length} hidden {hiddenSheets.length === 1 ? 'tab' : 'tabs'} detected
            </p>
          </div>
          <div>
            <Switch
              label="Include hidden rows/columns"
              on={o.includeHiddenRows}
              onClick={() => update({ ...o, includeHiddenRows: !o.includeHiddenRows })}
            >
              Include hidden rows/columns
            </Switch>
            <p>{hiddenRows} hidden rows detected</p>
          </div>
          <div>
            <Switch
              label="Convert RMB currency values to USD"
              on={o.convertRmbToUsd}
              onClick={() => update({ ...o, convertRmbToUsd: !o.convertRmbToUsd })}
            >
              Convert RMB currency values to USD
            </Switch>
            <p title={rateNote}>1 RMB = $0.1500 USD · Dec 8, 2026 demo rate</p>
          </div>
        </div>
      </section>
      {preview && (
        <Preview key={preview.id} book={book} s={preview} onClose={() => setPreview(null)} />
      )}
    </main>
  )
}
