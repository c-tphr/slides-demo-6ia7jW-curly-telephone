import { useRef, useState, type FormEvent } from 'react'
import { decks } from '../data'
import { displayIndex, type DeckData } from '../model'
import { Icon } from './Icon'
import { SourceSlide } from './Slides'

function DeckCard({ deck, onOpen }: { deck: DeckData; onOpen: () => void }) {
  return (
    <button className="deck-card" onClick={onOpen} aria-label={'Open ' + deck.titleEn}>
      <div className={'file-preview ' + deck.theme}>
        <div className="preview-sheet">
          <SourceSlide deck={deck} slide={deck.slides[0]} mini />
        </div>
      </div>
      <div className="card-detail">
        <h3>{deck.titleEn}</h3>
        <p>{deck.description}</p>
        <div className="card-meta">
          <Icon name="deck" size={15} />
          {deck.slides.length} slides
          <Icon name="right" size={15} />
        </div>
      </div>
    </button>
  )
}
export function Library({ open }: { open: (source: string | File) => Promise<void> }) {
  const [uuid, setUuid] = useState(''),
    [error, setError] = useState<{ kind: 'id' | 'file'; message: string } | null>(null),
    [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null)
  async function load(value: string | File) {
    try {
      setError(null)
      await open(value)
    } catch (e) {
      setError({
        kind: typeof value === 'string' ? 'id' : 'file',
        message: e instanceof Error ? e.message : 'Unable to open this deck.',
      })
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    void load(uuid)
  }
  return (
    <main id="main-content" tabIndex={-1} className="library page-shell">
      <div className="library-heading">
        <h1>Deck library</h1>
        <p>Open a presentation to translate and edit its slides side by side.</p>
      </div>
      <section className="library-section">
        <h2>Recent files</h2>
        <div className="deck-grid">
          {decks.map((d) => (
            <DeckCard deck={d} key={d.id} onOpen={() => void load(d.id)} />
          ))}
        </div>
      </section>
      <section className="library-section import-section">
        <h2 id="import-heading" tabIndex={-1}>
          Open a presentation
        </h2>
        <div className="import-grid">
          <div className="import-box">
            <h3>
              <label htmlFor="uuid">Source ID (UUID)</label>
            </h3>
            <form onSubmit={submit}>
              <input
                ref={input}
                id="uuid"
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter source UUID"
                aria-invalid={error?.kind === 'id' || undefined}
                aria-describedby={error?.kind === 'id' ? 'lookup-error' : undefined}
                value={uuid}
                onChange={(e) => {
                  setUuid(e.target.value)
                  setError(null)
                }}
              />
              <button className="button primary" type="submit">
                Look up <Icon name="arrow" size={15} />
              </button>
            </form>
            {error?.kind === 'id' && (
              <p id="lookup-error" role="alert" className="form-error">
                {error.message}
              </p>
            )}
            <div className="example-ids">
              <span>Example IDs</span>
              {decks.map((d, i) => (
                <button
                  key={d.id}
                  title={d.id}
                  onClick={() => {
                    setUuid(d.id)
                    setError(null)
                    input.current?.focus()
                  }}
                >
                  Deck {displayIndex(i + 1)}
                </button>
              ))}
            </div>
          </div>
          <div
            className={'upload-box' + (drag ? ' drag-active' : '')}
            onDragOver={(e) => {
              e.preventDefault()
              setDrag(true)
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false)
            }}
            onDrop={(e) => {
              e.preventDefault()
              setDrag(false)
              const f = e.dataTransfer.files[0]
              if (f) void load(f)
            }}
          >
            <span className="upload-icon">
              <Icon name="upload" size={24} />
            </span>
            <div>
              <h3>Drop a PowerPoint file</h3>
              <p>
                Drag a .pptx here or{' '}
                <button className="text-button" onClick={() => file.current?.click()}>
                  browse files
                </button>
              </p>
              <small>Mock upload opens the regional strategy sample.</small>
              {error?.kind === 'file' && (
                <p role="alert" className="form-error">
                  {error.message}
                </p>
              )}
            </div>
            <input
              ref={file}
              type="file"
              hidden
              aria-label="Upload PowerPoint file"
              tabIndex={-1}
              accept=".pptx"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void load(f)
                e.target.value = ''
              }}
            />
          </div>
        </div>
      </section>
    </main>
  )
}
