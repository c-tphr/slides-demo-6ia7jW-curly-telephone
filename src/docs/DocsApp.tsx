import { useEffect, useRef, useState } from 'react'
import { AppShell, SkipLink, type Stage } from '../components/AppShell'
import { Dialog } from '../components/Dialog'
import { Icon } from '../components/Icon'
import { useDraftSave } from '../useDraftSave'
import { useProductAddress } from '../useProductAddress'
import { readDocDraft, writeDocDraft } from './drafts'
import { Library, Triage } from './Intake'
import { Workspace } from './Workspace'
import type { DocOptions, DocState, DocumentData } from './model'
import { docIngestionService, docTranslationService, initialOptions, scopedPages } from './services'
import './docs.css'

export default function DocsApp({
  initialSource,
  onHome,
}: {
  initialSource?: string | File
  onHome: () => void
}) {
  const [stage, setStage] = useState<Stage>('library'),
    [doc, setDoc] = useState<DocumentData | null>(null)
  const [options, setOptions] = useState<DocOptions | null>(null),
    [state, setState] = useState<DocState | null>(null)
  const [notice, setNotice] = useState(''),
    [guide, setGuide] = useState(false),
    [step, setStep] = useState<number | null>(null)
  const [suppress, setSuppress] = useState(false)
  const toastTimer = useRef<number>(),
    progressTimer = useRef<number>(),
    focusImport = useRef(false)
  const autosave = useDraftSave(writeDocDraft),
    drafts = useRef(new Map<string, DocState>())
  useProductAddress('docs', stage, doc?.id)
  function toast(text: string) {
    clearTimeout(toastTimer.current)
    setNotice(text)
    toastTimer.current = window.setTimeout(() => setNotice(''), 4300)
  }
  function open(source: string | File) {
    const record = docIngestionService.loadDocument(source)
    let previous = drafts.current.get(record.id)
    if (!previous || autosave.status[record.id] === 'saved') {
      try {
        previous = readDocDraft(record)
        if (previous) drafts.current.set(record.id, previous)
        else drafts.current.delete(record.id)
      } catch {
        toast('Could not read the saved document. You can still edit and export it.')
      }
    }
    if (record.id !== doc?.id) setSuppress(false)
    setDoc(record)
    setOptions(previous?.options ?? initialOptions(record))
    setState(previous ?? null)
    setStage('triage')
    if (typeof source !== 'string')
      toast(
        'Live ' +
          (record.format === 'pdf' ? 'PDF extraction' : 'Word parsing') +
          ' is mocked. Opened ' +
          record.titleEn +
          '.'
      )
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
      clearInterval(progressTimer.current)
    }
  }, [initialSource])
  function focusPicker() {
    const el = document.getElementById('docs-import-heading')
    el?.focus({ preventScroll: true })
    el?.scrollIntoView({ block: 'center' })
  }
  useEffect(() => {
    document.title =
      {
        library: 'Document library',
        triage: 'Document triage',
        workspace: 'Translation workspace',
      }[stage] + ' · Workbench Docs'
    if (stage === 'library' && focusImport.current) {
      focusImport.current = false
      focusPicker()
    } else {
      document.getElementById('main-content')?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [stage])
  function change(next: DocState) {
    drafts.current.set(next.id, next)
    autosave.queue(next.id, next)
    setState(next)
    setOptions(next.options)
  }
  function translate() {
    if (!doc || !options || step !== null || !scopedPages(doc, options).length) return
    let n = 0
    setStep(0)
    progressTimer.current = window.setInterval(() => {
      n++
      if (n < 4) {
        setStep(n)
        return
      }
      clearInterval(progressTimer.current)
      try {
        change(docTranslationService.translateDocument(doc.id, options, state ?? undefined))
        setStage('workspace')
      } catch (e) {
        toast((e as Error).message)
      } finally {
        setStep(null)
      }
    }, 325)
  }
  function triage() {
    if (state) setOptions(state.options)
    setStage('triage')
  }
  const steps = [
    'Extracting document structure & sections',
    'Running SI Vision layout pass on ' +
      (doc && options
        ? scopedPages(doc, options).filter((n) => options.vlmPages.includes(n)).length
        : 0) +
      ' selected pages',
    'Translating prose, tables & footnotes',
    'Running deterministic coverage & invariance checks',
  ]
  return (
    <>
      <SkipLink />
      <AppShell
        product="Docs"
        onHome={onHome}
        stage={stage}
        hasDeck={!!doc}
        hasTranslation={!!state}
        goLibrary={() => setStage('library')}
        goImport={() => {
          if (stage === 'library') focusPicker()
          else {
            focusImport.current = true
            setStage('library')
          }
        }}
        goTriage={triage}
        goEditor={() => setStage('workspace')}
        openGuide={() => setGuide(true)}
      />
      {stage === 'library' ? (
        <Library open={open} />
      ) : stage === 'triage' && doc && options ? (
        <Triage
          key={doc.id}
          doc={doc}
          options={options}
          update={setOptions}
          translate={translate}
          back={() => setStage('library')}
        />
      ) : doc && state ? (
        <Workspace
          key={doc.id}
          doc={doc}
          state={state}
          change={change}
          toast={toast}
          back={() => setStage('library')}
          triage={triage}
          saveStatus={autosave.status[doc.id] ?? 'saved'}
          retrySave={() => autosave.retry(doc.id)}
          suppress={suppress}
          setSuppress={setSuppress}
        />
      ) : null}
      {step !== null && (
        <Dialog locked title="Translating document" onClose={() => {}}>
          <div className="progress-body">
            <p>Simulating the translation pipeline locally.</p>
            <ol className="stage-list" aria-live="polite">
              {steps.map((s, i) => (
                <li key={s} className={i < step ? 'complete' : i === step ? 'current' : ''}>
                  <span>
                    {i < step ? <Icon name="check" size={14} /> : String(i + 1).padStart(2, '0')}
                  </span>
                  {s}
                </li>
              ))}
            </ol>
            <progress value={step + 1} max={4} />
          </div>
        </Dialog>
      )}
      {guide && (
        <Dialog title="Document workflow guide" onClose={() => setGuide(false)}>
          <div className="guide-rows">
            {(
              [
                [
                  'folder',
                  'Open a document',
                  'Choose a sample or enter its source ID. A Word or PDF upload opens the matching sample archetype.',
                ],
                [
                  'focus',
                  'Choose the pages',
                  'Inspect page previews, select sections, and apply SI Vision to reconstruct complex pages.',
                ],
                [
                  'edit',
                  'Post-edit the translation',
                  'Edit English sentences, follow footnotes, and resolve amber issues. Split at the cursor with Ctrl+Enter or ⌘+Enter. Backspace at the start merges with the preceding sentence.',
                ],
                [
                  'notes',
                  'Review the English translation',
                  'Select a phrase or sentence and choose Add comment. Turn on Track my edits to record English changes. Translation review shows your feedback and lets you accept or reject each change.',
                ],
                [
                  'download',
                  'Export the document',
                  'Copy or inspect the current Markdown, or download a Word document with the selected pages and review comments.',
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
          <Icon name="info" size={15} />
          {notice}
          <button aria-label="Dismiss notice" onClick={() => setNotice('')}>
            <Icon name="x" size={13} />
          </button>
        </div>
      )}
    </>
  )
}
