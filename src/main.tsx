import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { FolioMark } from './components/Art'
import { Dialog } from './components/Dialog'
import { Icon, type IconName } from './components/Icon'
import { Library } from './components/Library'
import { Progress, Triage } from './components/Triage'
import { Workspace } from './components/Workspace'
import { ingestionService } from './services/ingestion'
import { translationService } from './services/translation'
import type { DeckData, DeckState } from './model'
import './style.css'

function App() {
  const [stage, setStage] = useState<'library' | 'triage' | 'workspace'>('library'),
    [deck, setDeck] = useState<DeckData | null>(null)
  const [saved, setSaved] = useState<Record<string, DeckState>>({}),
    [selected, setSelected] = useState<number[]>([])
  const [progress, setProgress] = useState<number | null>(null),
    [guide, setGuide] = useState(false),
    [notice, setNotice] = useState('')
  const timer = useRef<number>()
  const previousStage = useRef(stage)
  function toast(s: string) {
    clearTimeout(timer.current)
    setNotice(s)
    timer.current = window.setTimeout(() => setNotice(''), 4200)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (previousStage.current !== stage)
      document.getElementById('main-content')?.focus({ preventScroll: true })
    previousStage.current = stage
    window.scrollTo(0, 0)
    document.title =
      (stage === 'library'
        ? 'Deck library'
        : stage === 'triage'
          ? 'Slide triage'
          : 'Translation workspace') + ' · Folio'
  }, [stage])
  async function open(source: string | File) {
    const d = await ingestionService.loadDeck(source)
    setDeck(d)
    setSelected(saved[d.id]?.slides.filter((s) => s.vlmApplied).map((s) => s.index) ?? [])
    setStage('triage')
    if (typeof source !== 'string')
      toast('Live parsing is mocked. Opened the regional strategy sample.')
  }
  function change(d: DeckState) {
    setSaved((old) => ({ ...old, [d.id]: d }))
  }
  async function translate() {
    if (!deck || progress !== null) return
    setProgress(0)
    try {
      const output = await translationService.translateDeck(deck.id, selected)
      for (let n = 1; n < 5; n++) {
        await new Promise((r) => setTimeout(r, 390))
        if (n < 4) setProgress(n)
      }
      const previous = saved[deck.id]
      const slides = previous
        ? previous.slides.map((s) => translationService.reprocess(s, selected.includes(s.index)))
        : output
      change({ ...deck, slides })
      setStage('workspace')
    } catch (e) {
      toast((e as Error).message)
    } finally {
      setProgress(null)
    }
  }
  const guideRows: [IconName, string, string][] = [
    [
      'folder',
      'Open a deck',
      'Choose a sample, look up its source ID, or drop a .pptx to enter a sample workflow.',
    ],
    [
      'focus',
      'Inspect the source',
      'Preview the Chinese slides. Select a VLM layout pass to improve reading order and grouping on complex slides.',
    ],
    [
      'edit',
      'Review and post-edit',
      'Move between slides with the arrow keys. Hover to trace corresponding shapes, click English text to edit, and review amber omissions.',
    ],
    [
      'download',
      'Export your translation',
      'Inspect or copy the edited Markdown, or download an editable PowerPoint with visuals and speaker notes.',
    ],
  ]
  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="app-header">
        <div className="header-inner">
          <button
            className="brand"
            aria-label="Folio deck library"
            onClick={() => setStage('library')}
          >
            <FolioMark />
            <span>Folio</span>
          </button>
          <span className="brand-divider" />
          <span className="studio-name">Translation Studio</span>
          <div className="header-actions">
            <span className="local-status">
              <Icon name="folder" size={15} />
              Local workspace
            </span>
            <span className="header-divider" />
            <button className="guide-link" onClick={() => setGuide(true)}>
              <Icon name="book" size={17} />
              Workflow guide
            </button>
          </div>
        </div>
      </header>
      {stage === 'library' ? (
        <Library open={open} />
      ) : stage === 'triage' && deck ? (
        <Triage
          deck={deck}
          back={() => setStage('library')}
          selected={selected}
          setSelected={setSelected}
          translate={() => void translate()}
        />
      ) : deck && saved[deck.id] ? (
        <Workspace
          key={deck.id}
          deck={saved[deck.id]}
          change={change}
          library={() => setStage('library')}
          triage={() => {
            setSelected(saved[deck.id].slides.filter((s) => s.vlmApplied).map((s) => s.index))
            setStage('triage')
          }}
          toast={toast}
        />
      ) : null}
      {progress !== null && <Progress stage={progress} count={selected.length} />}
      {guide && (
        <Dialog title="Workflow guide" onClose={() => setGuide(false)}>
          <div className="guide-rows">
            {guideRows.map(([icon, title, body]) => (
              <div key={title}>
                <span className="small-icon">
                  <Icon name={icon} />
                </span>
                <section>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </section>
              </div>
            ))}
          </div>
          <div className="dialog-actions">
            <button className="button primary" onClick={() => setGuide(false)}>
              Close guide
              <Icon name="arrow" size={15} />
            </button>
          </div>
        </Dialog>
      )}
      {notice && (
        <div className="toast" role="status">
          <Icon name="info" size={16} />
          {notice}
          <button aria-label="Dismiss notice" onClick={() => setNotice('')}>
            <Icon name="x" size={14} />
          </button>
        </div>
      )}
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
