import { useEffect, useRef, useState } from 'react'
import { AppShell, SkipLink, type Stage } from '../components/AppShell'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { useDraftSave } from '../useDraftSave'
import { readWorkbookDraft, writeWorkbookDraft } from './drafts'
import { useProductAddress } from '../useProductAddress'
import { SheetLibrary, SheetTriage } from './Intake'
import { ReviewWorkspace } from './Workspace'
import { initialOptions, workbookIngestionService, workbookTranslationService } from './services'
import type { Options, WorkbookData, WorkbookState } from './model'
import './sheets.css'

export default function SheetsApp({
  initialSource,
  onHome,
}: {
  initialSource?: string | File
  onHome: () => void
}) {
  const [stage, setStage] = useState<Stage>('library'),
    [book, setBook] = useState<WorkbookData | null>(null)
  const [options, setOptions] = useState<Options | null>(null),
    [state, setState] = useState<WorkbookState | null>(null)
  const [notice, setNotice] = useState(''),
    [guide, setGuide] = useState(false),
    [step, setStep] = useState<number | null>(null)
  const [suppress, setSuppress] = useState(false)
  const toastTimer = useRef<number>(),
    processTimer = useRef<number>(),
    importFocus = useRef(false)
  const autosave = useDraftSave(writeWorkbookDraft)
  const drafts = useRef(new Map<string, WorkbookState>())
  useProductAddress('sheets', stage, book?.id)
  function toast(message: string) {
    clearTimeout(toastTimer.current)
    setNotice(message)
    toastTimer.current = window.setTimeout(() => setNotice(''), 4300)
  }
  function open(source: string | File) {
    const record = workbookIngestionService.loadWorkbook(source)
    let previous = drafts.current.get(record.id)
    if (!previous || autosave.status[record.id] === 'saved') {
      try {
        previous = readWorkbookDraft(record)
        if (previous) drafts.current.set(record.id, previous)
        else drafts.current.delete(record.id)
      } catch {
        toast('Could not read the saved workbook. You can still edit and export it.')
      }
    }
    if (book?.id !== record.id) setSuppress(false)
    setBook(record)
    setOptions(previous?.options ?? initialOptions(record))
    setState(previous ?? null)
    setStage('triage')
    if (typeof source !== 'string')
      toast('Live parsing is mocked. Opened the East China budget tracker sample.')
  }
  useEffect(() => {
    if (initialSource) {
      try {
        open(initialSource)
      } catch (e) {
        toast((e as Error).message)
      }
    }
    return () => {
      clearTimeout(toastTimer.current)
      clearInterval(processTimer.current)
    }
  }, [initialSource])
  useEffect(() => {
    document.title =
      { library: 'Workbook library', triage: 'Sheet triage', workspace: 'Translation workspace' }[
        stage
      ] + ' · Workbench Sheets'
    if (stage === 'library' && importFocus.current) {
      focusImport()
      importFocus.current = false
    } else {
      document.getElementById('main-content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [stage])
  function focusImport() {
    const el = document.getElementById('sheet-import-heading')
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ block: 'center' })
  }
  function goImport() {
    if (stage === 'library') focusImport()
    else {
      importFocus.current = true
      setStage('library')
    }
  }
  function change(next: WorkbookState) {
    drafts.current.set(next.book.id, next)
    autosave.queue(next.book.id, next)
    setState(next)
    setOptions(next.options)
  }
  function translate() {
    if (!book || !options || !options.includedSheetIds.length || step !== null) return
    setStep(0)
    let n = 0
    processTimer.current = window.setInterval(() => {
      n++
      if (n < 4) setStep(n)
      else {
        clearInterval(processTimer.current)
        change(workbookTranslationService.translateWorkbook(book.id, options, state ?? undefined))
        setStage('workspace')
        setStep(null)
      }
    }, 325)
  }
  const steps = [
    'Parsing workbook sheets & styles',
    'Running SI Vision on ' +
      options?.vlmSheetIds.filter((id) => options.includedSheetIds.includes(id)).length +
      ' selected sheets',
    'Translating sheets & tab names',
    'Running deterministic static-table checks',
  ]
  return (
    <>
      <SkipLink />
      <AppShell
        product="Sheets"
        onHome={onHome}
        stage={stage}
        hasDeck={!!book}
        hasTranslation={!!state}
        goLibrary={() => setStage('library')}
        goImport={goImport}
        goTriage={() => {
          if (book) {
            if (state) setOptions(state.options)
            setStage('triage')
          }
        }}
        goEditor={() => setStage('workspace')}
        openGuide={() => setGuide(true)}
      />
      {stage === 'library' ? (
        <SheetLibrary open={open} />
      ) : stage === 'triage' && book && options ? (
        <SheetTriage
          book={book}
          options={options}
          update={setOptions}
          back={() => setStage('library')}
          translate={translate}
        />
      ) : state ? (
        <ReviewWorkspace
          saveStatus={autosave.status[state.book.id] ?? 'saved'}
          retrySave={() => autosave.retry(state.book.id)}
          key={state.book.id}
          state={state}
          change={change}
          back={() => setStage('library')}
          triage={() => setStage('triage')}
          toast={toast}
          suppress={suppress}
          setSuppress={setSuppress}
        />
      ) : null}
      {step !== null && (
        <Dialog locked title="Translating workbook" onClose={() => {}}>
          <div className="progress-body">
            <p>Simulating the translation pipeline locally.</p>
            <ol className="stage-list" aria-live="polite">
              {steps.map((label, i) => (
                <li key={label} className={i < step ? 'complete' : i === step ? 'current' : ''}>
                  <span>
                    {i < step ? <Icon name="check" size={14} /> : String(i + 1).padStart(2, '0')}
                  </span>
                  {label}
                </li>
              ))}
            </ol>
            <progress value={step + 1} max={4} />
          </div>
        </Dialog>
      )}
      {guide && (
        <Dialog title="Workbook workflow guide" onClose={() => setGuide(false)}>
          <div className="guide-rows">
            {(
              [
                [
                  'folder',
                  'Open a workbook',
                  'Choose a sample, look up its source ID, or drop an .xlsx file to open the sample budget tracker.',
                ],
                [
                  'focus',
                  'Review source sheets',
                  'Preview each tab, include hidden content and run SI Vision to reconstruct grouped fields or charts.',
                ],
                [
                  'edit',
                  'Post-edit the translation',
                  'Click English cells or chart labels to edit. Review amber issues and apply repeated translations across selected sheets.',
                ],
                [
                  'download',
                  'Export your work',
                  'Copy or inspect clean Markdown, or download the translated workbook with formatting, comments and visuals.',
                ],
              ] as const
            ).map(([icon, title, body]) => (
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
