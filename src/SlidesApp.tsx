import { useEffect, useRef, useState } from 'react'
import { AppShell, SkipLink, type Stage } from './components/AppShell'
import { Dialog } from './components/Dialog'
import { Icon, type IconName } from './components/Icon'
import { Library } from './components/Library'
import { Progress, Triage } from './components/Triage'
import { Workspace } from './components/Workspace'
import { ingestionService } from './services/ingestion'
import { readDraft, writeDraft } from './services/drafts'
import { translationService } from './services/translation'
import { useDraftSave } from './useDraftSave'
import { useProductAddress } from './useProductAddress'
import type { DeckData, DeckState } from './model'
import { createFileReview } from './review/model'

function focusImport() {
  const heading = document.getElementById('import-heading')
  heading?.focus({ preventScroll: true })
  heading?.scrollIntoView({ block: 'center' })
}

export default function SlidesApp({
  initialSource,
  onHome,
}: {
  initialSource?: string | File
  onHome: () => void
}) {
  const [stage, setStage] = useState<Stage>('library'),
    [deck, setDeck] = useState<DeckData | null>(null)
  const [saved, setSaved] = useState<Record<string, DeckState>>({}),
    [selected, setSelected] = useState<number[]>([])
  const [progress, setProgress] = useState<number | null>(null),
    [guide, setGuide] = useState(false),
    [notice, setNotice] = useState('')
  const timer = useRef<number>()
  const autosave = useDraftSave(writeDraft)
  useProductAddress('slides', stage, deck?.id)
  const previousStage = useRef(stage)
  const importRequested = useRef(false)
  function toast(s: string) {
    clearTimeout(timer.current)
    setNotice(s)
    timer.current = window.setTimeout(() => setNotice(''), 4200)
  }
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    if (stage === 'library' && importRequested.current) {
      importRequested.current = false
      focusImport()
    } else {
      if (previousStage.current !== stage)
        document.getElementById('main-content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
    previousStage.current = stage
    document.title =
      (stage === 'library'
        ? 'Deck library'
        : stage === 'triage'
          ? 'Slide triage'
          : 'Translation workspace') + ' · Workbench Slides'
  }, [stage])
  function showLibrary() {
    if (stage === 'library') {
      document.getElementById('main-content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    } else {
      setStage('library')
    }
  }
  function showImport() {
    if (stage === 'library') {
      focusImport()
    } else {
      importRequested.current = true
      setStage('library')
    }
  }
  function showTriage() {
    if (!deck || stage === 'triage') return
    if (saved[deck.id])
      setSelected(saved[deck.id].slides.filter((s) => s.vlmApplied).map((s) => s.index))
    setStage('triage')
  }
  async function open(source: string | File) {
    const d = await ingestionService.loadDeck(source)
    let previous = saved[d.id]
    if (!previous || autosave.status[d.id] === 'saved') {
      try {
        const draft = await readDraft(d)
        if (draft) {
          previous = draft
          setSaved((old) => ({ ...old, [d.id]: draft }))
        }
      } catch {
        toast(
          'Could not open the draft in browser storage. You can still edit and export this deck.'
        )
      }
    }
    setDeck(d)
    setSelected(previous?.slides.filter((s) => s.vlmApplied).map((s) => s.index) ?? [])
    setStage('triage')
    if (typeof source !== 'string')
      toast('Live parsing is mocked. Opened the regional strategy sample.')
  }
  useEffect(() => {
    if (initialSource) void open(initialSource).catch((error: Error) => toast(error.message))
  }, [initialSource])
  function change(d: DeckState) {
    setSaved((old) => ({ ...old, [d.id]: d }))
    autosave.queue(d.id, d)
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
      change({ ...deck, slides, review: previous?.review ?? createFileReview() })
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
      'Preview the Chinese slides. For slides with several columns or diagrams, turn on SI Vision to help keep related text and pictures together in English.',
    ],
    [
      'edit',
      'Review and post-edit',
      'Move between slides with the arrow keys. Hover to trace corresponding shapes, click English text to edit, and review amber omissions. Enable Track my edits or add a named comment for another translator.',
    ],
    [
      'download',
      'Export your translation',
      'Inspect or copy the edited Markdown, or download an editable PowerPoint with visuals, speaker notes, and translation feedback.',
    ],
  ]
  return (
    <>
      <SkipLink />
      <AppShell
        onHome={onHome}
        stage={stage}
        hasDeck={!!deck}
        hasTranslation={!!deck && !!saved[deck.id]}
        goLibrary={showLibrary}
        goImport={showImport}
        goTriage={showTriage}
        goEditor={() => setStage('workspace')}
        openGuide={() => setGuide(true)}
      />
      {stage === 'library' ? (
        <Library open={open} />
      ) : stage === 'triage' && deck ? (
        <Triage
          deck={deck}
          back={showLibrary}
          selected={selected}
          setSelected={setSelected}
          translate={() => void translate()}
        />
      ) : deck && saved[deck.id] ? (
        <Workspace
          key={deck.id}
          deck={saved[deck.id]}
          change={change}
          saveStatus={autosave.status[deck.id] ?? 'pending'}
          retrySave={() => autosave.retry(deck.id)}
          library={showLibrary}
          triage={showTriage}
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
