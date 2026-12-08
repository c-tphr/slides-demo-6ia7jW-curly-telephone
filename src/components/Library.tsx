import { useRef, useState, type FormEvent } from 'react'
import { decks } from '../data'
import { displayIndex, type DeckData } from '../model'
import { Icon } from './Icon'
import { CoverArt } from './Art'

export function DeckCard({
  deck,
  index,
  onOpen,
}: {
  deck: DeckData
  index: number
  onOpen: () => void
}) {
  const lines = [
    ['华东区市场', '战略复盘'],
    ['供应链风控', '系统架构'],
    ['智能客服', '多代理工作流'],
  ][index]
  return (
    <button
      className={'deck-card ' + deck.theme}
      onClick={onOpen}
      aria-label={'Open ' + deck.titleEn}
    >
      <div className="card-cover">
        <div className="cover-copy">
          <span className="cover-category">{deck.category}</span>
          <strong lang="zh-CN">
            {lines.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </strong>
        </div>
        <CoverArt theme={deck.theme} printed />
      </div>
      <div className="card-detail">
        <div className="card-title">
          <h3>{deck.titleEn}</h3>
          <Icon name="upRight" size={16} />
        </div>
        <p>{deck.description}</p>
        <div className="card-meta">
          <Icon name="deck" size={14} />
          {deck.slides.length} slides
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
        <div>
          <h1>Deck library</h1>
          <p>Open a presentation to translate and edit its slides side by side.</p>
        </div>
        <div className="language-pair" aria-label="Chinese to English">
          <Icon name="translate" size={17} /> Chinese <Icon name="arrow" size={14} /> English
        </div>
      </div>
      <section className="library-section">
        <div className="section-heading">
          <h2>Recent files</h2>
        </div>
        <div className="deck-grid">
          {decks.map((d, i) => (
            <DeckCard deck={d} key={d.id} index={i} onOpen={() => void load(d.id)} />
          ))}
        </div>
      </section>
      <section className="library-section import-section">
        <div className="section-heading">
          <h2>Open a presentation</h2>
        </div>
        <div className="import-grid">
          <div className="import-box">
            <div className="import-heading">
              <h3>
                <label htmlFor="uuid">Source ID (UUID)</label>
              </h3>
            </div>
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
              <button className="button" type="submit">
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
