import { useEffect, useRef, useState } from 'react'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { Switch } from '../components/Triage'
import { documents } from './fixtures'
import type { DocOptions, DocumentData } from './model'
import { parsePageRange, scopedPages } from './services'
import { SourcePaper } from './Paper'

export function Library({ open }: { open: (source: string | File) => void }) {
  const [id, setId] = useState(''),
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
    <main className="page-shell library" tabIndex={-1} id="main-content">
      <div className="library-heading">
        <h1>Document library</h1>
        <p>Open a document to translate and review its pages side by side.</p>
      </div>
      <section className="library-section">
        <h2>Recent files</h2>
        <div className="deck-grid">
          {documents.map((d, i) => (
            <button
              key={d.id}
              className="deck-card"
              aria-label={'Open ' + d.titleEn}
              onClick={() => load(d.id)}
            >
              <div className={'file-preview doc-cover cover-' + i} aria-hidden="true">
                <div className="doc-stack">
                  <SourcePaper doc={d} page={i === 2 ? 3 : 1} mini />
                </div>
              </div>
              <div className="card-detail">
                <h3>{d.titleEn}</h3>
                <p>{d.description}</p>
                <div className="card-meta">
                  <Icon name="notes" size={14} />.{d.format} · {d.pageCount} pages
                  <Icon name="right" size={15} />
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>
      <section className="library-section import-section">
        <h2 id="docs-import-heading" tabIndex={-1}>
          Open a document
        </h2>
        <div className="import-grid">
          <div className="import-box">
            <div className="doc-choice-head">
              <h3>
                <label htmlFor="doc-uuid">Source ID (UUID)</label>
              </h3>
              <select
                aria-label="Select sample ID"
                value=""
                onChange={(e) => {
                  setId(e.target.value)
                  setError('')
                }}
              >
                <option value="">Use a sample ID</option>
                {documents.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.titleEn}
                  </option>
                ))}
              </select>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                load(id)
              }}
            >
              <input
                id="doc-uuid"
                value={id}
                spellCheck={false}
                placeholder="Enter source UUID"
                onChange={(e) => setId(e.target.value)}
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
              <h3>Drop a Word or PDF document</h3>
              <p>
                Drag a .docx or .pdf here or{' '}
                <button className="text-button" onClick={() => picker.current?.click()}>
                  browse files
                </button>
              </p>
              <small>Mock upload opens a matching sample.</small>
            </div>
            <input
              hidden
              ref={picker}
              type="file"
              accept=".docx,.pdf"
              aria-label="Upload document"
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

export function Triage({
  doc,
  options: o,
  update,
  back,
  translate,
}: {
  doc: DocumentData
  options: DocOptions
  update: (v: DocOptions) => void
  back: () => void
  translate: () => void
}) {
  const [preview, setPreview] = useState<number | null>(null)
  const timer = useRef<number>()
  useEffect(() => () => clearTimeout(timer.current), [])
  const pages = Array.from({ length: doc.pageCount }, (_, i) => i + 1)
  const included = scopedPages(doc, o),
    all = pages.every((n) => o.vlmPages.includes(n))
  const invalid = !parsePageRange(o.pageRange, doc.pageCount).length
  return (
    <main className="page-shell triage" tabIndex={-1} id="main-content">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button onClick={back}>Document library</button>
        <Icon name="right" size={13} />
        <span aria-current="page">Document triage</span>
      </nav>
      <div className="page-title">
        <div>
          <h1>{doc.titleEn}</h1>
          <p lang="zh-CN">{doc.titleZh}</p>
        </div>
        <div className="triage-actions">
          <button className="button primary" disabled={!included.length} onClick={translate}>
            Translate Document <Icon name="arrow" size={15} />
          </button>
          <p className="triage-summary" aria-live="polite">
            {included.length} of {doc.pageCount} pages selected
          </p>
        </div>
      </div>
      <section className="triage-shelf">
        <div className="triage-toolbar">
          <div className="triage-toolbar-heading">
            <h2>
              Source pages <span>({doc.pageCount})</span>
            </h2>
            <Switch
              label="Apply SI Vision to all pages"
              on={all}
              onClick={() => update({ ...o, vlmPages: all ? [] : pages })}
            >
              Apply SI Vision to all pages
            </Switch>
          </div>
          <p>
            Inspect the source pages. SI Vision restores reading order, interprets figures, and
            transcribes official seals.
          </p>
        </div>
        <div className="doc-triage-grid">
          {pages.map((page) => {
            const on = o.vlmPages.includes(page)
            const title = doc.sections.find(
              (s) => s.startPage <= page && s.endPage >= page
            )?.titleEn
            return (
              <article className={'triage-card' + (on ? ' vision-selected' : '')} key={page}>
                <button
                  className="preview-button doc-preview-button"
                  aria-label={'Preview page ' + page}
                  onClick={() => {
                    clearTimeout(timer.current)
                    setPreview(page)
                  }}
                  onPointerMove={(e) => {
                    if (e.pointerType === 'mouse' && !timer.current)
                      timer.current = window.setTimeout(() => {
                        timer.current = undefined
                        setPreview(page)
                      }, 850)
                  }}
                  onPointerLeave={() => {
                    clearTimeout(timer.current)
                    timer.current = undefined
                  }}
                >
                  <SourcePaper doc={doc} page={page} mini />
                  <span className="enlarge">
                    <Icon name="expand" size={14} />
                  </span>
                </button>
                <div className="triage-card-body">
                  <div className="triage-caption">
                    <span>Page {page}</span>
                    <h3>{title}</h3>
                  </div>
                  <div className="triage-controls">
                    <Switch
                      on={on}
                      label={'SI Vision on page ' + page}
                      onClick={() =>
                        update({
                          ...o,
                          vlmPages: on
                            ? o.vlmPages.filter((n) => n !== page)
                            : [...o.vlmPages, page],
                        })
                      }
                    >
                      SI Vision
                    </Switch>
                    {doc.vlmRecommendedPages.includes(page) && (
                      <span className="recommend" tabIndex={0} aria-describedby={'rec-' + page}>
                        <Icon name="focus" size={13} />
                        Recommended for SI Vision
                        <Icon name="info" size={12} />
                        <span id={'rec-' + page} role="tooltip">
                          Placeholder: Production will populate recommendations automatically via a
                          multimodal page classifier.
                        </span>
                      </span>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </section>
      <section className="doc-scope">
        <h2>Document options</h2>
        <div className="doc-scope-grid">
          <fieldset>
            <legend>Sections</legend>
            {doc.sections.map((s) => (
              <label key={s.id}>
                <input
                  type="checkbox"
                  aria-label={'Include ' + s.titleEn}
                  checked={o.includedSectionIds.includes(s.id)}
                  onChange={(e) =>
                    update({
                      ...o,
                      includedSectionIds: e.target.checked
                        ? [...o.includedSectionIds, s.id]
                        : o.includedSectionIds.filter((id) => id !== s.id),
                    })
                  }
                />
                <span>
                  {s.titleEn}
                  <small>
                    {s.startPage === s.endPage
                      ? 'Page ' + s.startPage
                      : 'Pages ' + s.startPage + '–' + s.endPage}
                  </small>
                </span>
              </label>
            ))}
          </fieldset>
          <div className="doc-scope-fields">
            <label>
              <strong>Page range</strong>
              <input
                aria-label="Page range"
                aria-invalid={invalid}
                value={o.pageRange}
                onChange={(e) => update({ ...o, pageRange: e.target.value })}
                placeholder="All or 1-4"
              />
            </label>
            {invalid && (
              <p className="form-error" role="alert">
                Use All, a page number, or a range within pages 1–{doc.pageCount}.
              </p>
            )}
            <Switch
              label="Auto-strip repeated running headers, footers & page numbers"
              on={o.stripRunningHeadersFooters}
              onClick={() =>
                update({ ...o, stripRunningHeadersFooters: !o.stripRunningHeadersFooters })
              }
            >
              Auto-strip repeated running headers, footers &amp; page numbers
            </Switch>
            {doc.hasTrackChanges && (
              <label>
                <strong>
                  Track Changes{' '}
                  <span className="doc-tag">
                    {doc.trackChangesCount} tracked revisions detected
                  </span>
                </strong>
                <select
                  aria-label="Track Changes"
                  value={o.trackChangesMode}
                  onChange={(e) =>
                    update({
                      ...o,
                      trackChangesMode: e.target.value as DocOptions['trackChangesMode'],
                    })
                  }
                >
                  <option value="final">Translate final accepted text</option>
                  <option value="flag">Flag unresolved revisions inline</option>
                </select>
              </label>
            )}
          </div>
        </div>
      </section>
      {preview !== null && (
        <Dialog
          wide
          title={'Source preview · Page ' + preview + ' of ' + doc.pageCount}
          onClose={() => setPreview(null)}
        >
          <div className="doc-lightbox">
            <SourcePaper doc={doc} page={preview} />
          </div>
          <div className="dialog-actions">
            <button
              className="button"
              disabled={preview === 1}
              onClick={() => setPreview(preview - 1)}
            >
              Previous page
            </button>
            <button
              className="button"
              disabled={preview === doc.pageCount}
              onClick={() => setPreview(preview + 1)}
            >
              Next page
            </button>
          </div>
        </Dialog>
      )}
    </main>
  )
}
