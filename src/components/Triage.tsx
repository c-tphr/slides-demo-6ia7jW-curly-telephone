import { useState } from 'react'
import { displayIndex, type DeckData } from '../model'
import { Dialog } from './Dialog'
import { SourceSlide } from './Slides'
import { Icon } from './Icon'
export const classifierHint =
  'Placeholder: Production will populate recommendations automatically via a multimodal slide classifier.'
export function Switch({
  on,
  onClick,
  label,
  children,
}: {
  on: boolean
  onClick: () => void
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={on}
      className={'switch' + (on ? ' on' : '')}
      onClick={onClick}
    >
      <span className="switch-track" aria-hidden="true" />
      {children}
    </button>
  )
}
export function Triage({
  deck,
  back,
  selected,
  setSelected,
  translate,
}: {
  deck: DeckData
  back: () => void
  selected: number[]
  setSelected: (a: number[]) => void
  translate: () => void
}) {
  const [preview, setPreview] = useState<number | null>(null)
  function toggle(i: number) {
    setSelected(selected.includes(i) ? selected.filter((n) => n !== i) : [...selected, i])
  }
  return (
    <main id="main-content" tabIndex={-1} className="triage page-shell">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button onClick={back}>Deck library</button>
        <Icon name="right" size={13} />
        <span aria-current="page">Slide triage</span>
      </nav>
      <div className="page-title">
        <div>
          <h1>{deck.titleEn}</h1>
          <p lang="zh-CN">{deck.titleZh}</p>
        </div>
        <div className="triage-actions">
          <button className="button primary" onClick={translate}>
            Translate Deck
            <Icon name="arrow" size={15} />
          </button>
          <p className="triage-summary" aria-live="polite">
            {selected.length} of {deck.slides.length} slides selected for SI Vision
          </p>
        </div>
      </div>
      <section className="triage-shelf" aria-labelledby="source-slides-heading">
        <div className="triage-toolbar">
          <div className="triage-toolbar-heading">
            <h2 id="source-slides-heading">
              Source slides <span>({deck.slides.length})</span>
            </h2>
            <div className="switch-label">
              <Switch
                on={selected.length === deck.slides.length}
                onClick={() =>
                  setSelected(
                    selected.length === deck.slides.length ? [] : deck.slides.map((s) => s.index)
                  )
                }
                label="Apply SI Vision to all slides"
              >
                Apply SI Vision to all slides
              </Switch>
            </div>
          </div>
          <p>
            Turn on SI Vision for slides with diagrams or several columns. This SI tool looks at the
            whole slide to help keep labels with the right pictures and steps in the right order.
          </p>
        </div>
        <div className="triage-grid">
          {deck.slides.map((s) => (
            <article
              key={s.index}
              className={'triage-card' + (selected.includes(s.index) ? ' vision-selected' : '')}
            >
              <button
                onClick={() => setPreview(s.index - 1)}
                className="preview-button"
                aria-label={'Preview source slide ' + s.index}
              >
                <SourceSlide slide={s} deck={deck} mini />
                <span className="enlarge" aria-hidden="true">
                  <Icon name="expand" size={14} />
                </span>
              </button>
              <div className="triage-card-body">
                <div className="triage-caption">
                  <span>{displayIndex(s.index)}</span>
                  <h3>{s.titleEn}</h3>
                </div>
                <div className="triage-controls">
                  <div className="switch-label">
                    <Switch
                      label={'SI Vision on slide ' + s.index}
                      on={selected.includes(s.index)}
                      onClick={() => toggle(s.index)}
                    >
                      SI Vision
                    </Switch>
                  </div>
                  {s.vlmRecommended && (
                    <span
                      className="recommend"
                      tabIndex={0}
                      aria-describedby={'vlm-hint-' + s.index}
                    >
                      <Icon name="focus" size={13} />
                      Recommended for SI Vision
                      <Icon name="info" size={12} />
                      <span id={'vlm-hint-' + s.index} role="tooltip">
                        {classifierHint}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
      {preview !== null && (
        <Dialog
          title={'Source preview · Slide ' + (preview + 1) + ' of ' + deck.slides.length}
          onClose={() => setPreview(null)}
          wide
        >
          <SourceSlide slide={deck.slides[preview]} deck={deck} />
          <div className="preview-footer">
            <span lang="zh-CN">{deck.slides[preview].sourceShapes[0].zhContent}</span>
            <div className="button-row">
              <button
                className="icon-button"
                aria-label="Previous preview"
                disabled={preview === 0}
                onClick={() => setPreview(preview - 1)}
              >
                <Icon name="left" />
              </button>
              <button
                className="icon-button"
                aria-label="Next preview"
                disabled={preview === deck.slides.length - 1}
                onClick={() => setPreview(preview + 1)}
              >
                <Icon name="right" />
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </main>
  )
}
export function Progress({ count, stage }: { count: number; stage: number }) {
  const steps = [
    'Extracting slide structure',
    'Running SI Vision on ' + count + ' selected slides',
    'Translating to semantic English',
    'Running deterministic coverage checks',
  ]
  return (
    <Dialog title="Translating deck" onClose={() => {}} locked>
      <div className="progress-body">
        <p>Simulating the translation pipeline locally.</p>
        <ol className="stage-list" aria-live="polite">
          {steps.map((s, i) => (
            <li key={s} className={i < stage ? 'complete' : i === stage ? 'current' : ''}>
              <span>{i < stage ? <Icon name="check" size={14} /> : displayIndex(i + 1)}</span>
              {s}
            </li>
          ))}
        </ol>
        <progress value={stage + 1} max={4} />
      </div>
    </Dialog>
  )
}
