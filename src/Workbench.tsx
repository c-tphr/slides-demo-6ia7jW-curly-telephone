import { useEffect, useRef, useState, type FormEvent } from 'react'
import { LanguagePair, SkipLink } from './components/AppShell'
import { SlidesMark } from './components/Art'
import { Icon } from './components/Icon'

export type Product = 'slides' | 'sheets' | 'docs'
type Launch = (product: Product, id: string, file?: File) => void

async function findSource(value: string | File) {
  if (typeof value !== 'string') {
    if (/\.(docx|pdf)$/i.test(value.name)) {
      const { docIngestionService } = await import('./docs/services')
      const doc = await docIngestionService.loadDocument(value)
      return { product: 'docs' as const, id: doc.id }
    }
    if (/\.xlsx$/i.test(value.name)) {
      const { workbooks } = await import('./sheets/fixtures')
      return { product: 'sheets' as const, id: workbooks[0].id }
    }
    if (/\.pptx$/i.test(value.name)) {
      const { decks } = await import('./data')
      return { product: 'slides' as const, id: decks[0].id }
    }
    throw new Error('Choose a Word (.docx), PDF (.pdf), Excel (.xlsx), or PowerPoint (.pptx) file.')
  }

  const id = value.trim().toLowerCase()
  if (!id) throw new Error('Enter a source ID.')
  const [{ decks }, { workbooks }, { documents }] = await Promise.all([
    import('./data'),
    import('./sheets/fixtures'),
    import('./docs/fixtures'),
  ])
  if (documents.some((doc) => doc.id === id)) return { product: 'docs' as const, id }
  if (workbooks.some((book) => book.id === id)) return { product: 'sheets' as const, id }
  if (decks.some((deck) => deck.id === id)) return { product: 'slides' as const, id }
  throw new Error(
    'No file matches this source ID. Check the ID or choose a file from a library below.'
  )
}

export function Workbench({ launch }: { launch: Launch }) {
  const [id, setId] = useState('')
  const [error, setError] = useState<{ field: 'id' | 'file'; message: string } | null>(null)
  const [dragging, setDragging] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const sequence = useRef(0)

  useEffect(() => {
    document.title = 'Workbench'
    window.scrollTo(0, 0)
    return () => {
      sequence.current++
    }
  }, [])

  async function open(value: string | File) {
    const request = ++sequence.current
    setError(null)
    try {
      const { product, id } = await findSource(value)
      if (request === sequence.current)
        launch(product, id, typeof value === 'string' ? undefined : value)
    } catch (e) {
      if (request === sequence.current) {
        setError({
          field: typeof value === 'string' ? 'id' : 'file',
          message: e instanceof Error ? e.message : 'Could not open the file. Try again.',
        })
      }
    }
  }
  function submit(event: FormEvent) {
    event.preventDefault()
    void open(id)
  }

  return (
    <div className="workbench-home">
      <SkipLink />
      <header className="app-header">
        <span className="brand">
          <SlidesMark />
          <strong>Workbench</strong>
        </span>
        <LanguagePair />
      </header>
      <main id="main-content" tabIndex={-1} className="launch-main">
        <h1>Open a file</h1>
        <p className="launch-intro">Translate a document, workbook, or presentation.</p>
        <div className="launch-panel">
          <form className="launch-form" onSubmit={submit}>
            <label htmlFor="source-id">Source ID</label>
            <div className="launch-inputs">
              <input
                id="source-id"
                value={id}
                spellCheck={false}
                autoComplete="off"
                placeholder="Enter source UUID"
                aria-invalid={error?.field === 'id' || undefined}
                aria-describedby={error?.field === 'id' ? 'source-error' : undefined}
                onChange={(event) => {
                  setId(event.target.value)
                  setError(null)
                  sequence.current++
                }}
              />
              <button className="button primary" type="submit">
                Open <Icon name="arrow" size={16} />
              </button>
            </div>
            {error?.field === 'id' && (
              <p role="alert" id="source-error" className="form-error">
                {error.message}
              </p>
            )}
          </form>
          <div className="launch-separator">or</div>
          <div
            className={'launch-drop' + (dragging ? ' is-dragging' : '')}
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false)
            }}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              const file = event.dataTransfer.files[0]
              if (file) void open(file)
            }}
          >
            <Icon name="upload" size={24} />
            <div>
              <p>
                Drop a file here or{' '}
                <button
                  type="button"
                  className="text-button"
                  onClick={() => picker.current?.click()}
                >
                  browse files
                </button>
              </p>
              <small>.docx, .pdf, .xlsx, .pptx · Opens a sample of the same type</small>
            </div>
            <input
              ref={picker}
              type="file"
              accept=".docx,.pdf,.xlsx,.pptx"
              hidden
              aria-label="Upload a Word, PDF, Excel, or PowerPoint file"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void open(file)
                event.target.value = ''
              }}
            />
          </div>
          {error?.field === 'file' && (
            <p role="alert" className="form-error">
              {error.message}
            </p>
          )}
        </div>
        <nav className="launch-libraries" aria-label="Sample file libraries">
          <a href="#/docs">
            <Icon name="file" size={19} />
            Document library
            <Icon name="right" size={14} />
          </a>
          <a href="#/sheets">
            <Icon name="sheet" size={19} />
            Workbook library
            <Icon name="right" size={14} />
          </a>
          <a href="#/slides">
            <Icon name="deck" size={19} />
            Deck library
            <Icon name="right" size={14} />
          </a>
        </nav>
      </main>
    </div>
  )
}
