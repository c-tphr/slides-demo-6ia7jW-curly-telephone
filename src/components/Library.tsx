import { useRef, useState, type FormEvent } from 'react'
import { decks } from '../data'
import { displayIndex, type DeckData } from '../model'
import { Icon } from './Icon'
import { CoverArt, StudioArt } from './Art'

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
          <span className="cover-category">
            <i />
            {deck.category}
          </span>
          <strong lang="zh-CN">
            {lines.map((l) => (
              <span key={l}>{l}</span>
            ))}
          </strong>
        </div>
        <CoverArt theme={deck.theme} />
      </div>
      <div className="card-detail">
        <h3>{deck.titleEn}</h3>
        <p>{deck.description}</p>
        <div className="card-meta">
          <span>
            <Icon name="deck" size={15} />
            {deck.slides.length} slides
          </span>
          <i />
          <span>ZH → EN</span>
          <span className="card-open">
            <Icon name="arrow" size={16} />
          </span>
        </div>
      </div>
    </button>
  )
}
export function Library({ open }: { open: (source: string | File) => Promise<void> }) {
  const [uuid, setUuid] = useState(''),
    [error, setError] = useState(''),
    [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null),
    file = useRef<HTMLInputElement>(null)
  async function load(value: string | File) {
    try {
      setError('')
      await open(value)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to open this deck.')
    }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    void load(uuid)
  }
  return (
    <main className="library page-shell">
      <section className="library-hero">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="hero-rule" />
            Translation workspace
          </div>
          <h1>Deck library</h1>
          <p>
            Translate Chinese presentations into editable English slides,
            <br className="large-only" /> with source and translation side by side.
          </p>
          <div className="language-pair">
            <Icon name="translate" size={15} />
            <span>Chinese</span>
            <Icon name="arrow" size={13} />
            <span>English</span>
          </div>
        </div>
        <StudioArt />
      </section>
      <section className="library-section">
        <div className="section-heading">
          <div>
            <h2>Sample decks</h2>
            <p>Choose a deck to inspect its slides and configure translation.</p>
          </div>
          <span className="section-count">
            <Icon name="layers" size={14} />3 decks
          </span>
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
              <span className="small-icon">
                <Icon name="id" size={18} />
              </span>
              <h3>Look up a source ID</h3>
            </div>
            <form onSubmit={submit}>
              <label className="sr-only" htmlFor="uuid">
                Source ID (UUID)
              </label>
              <input
                ref={input}
                id="uuid"
                autoComplete="off"
                spellCheck={false}
                placeholder="Enter source UUID"
                value={uuid}
                onChange={(e) => {
                  setUuid(e.target.value)
                  setError('')
                }}
              />
              <button className="button" type="submit">
                Look up <Icon name="arrow" size={15} />
              </button>
            </form>
            <div className="example-ids">
              <span>Example IDs</span>
              {decks.map((d, i) => (
                <button
                  key={d.id}
                  title={d.id}
                  onClick={() => {
                    setUuid(d.id)
                    setError('')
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
            </div>
            <input
              ref={file}
              type="file"
              className="sr-only"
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
        {error && (
          <p role="alert" className="form-error">
            <Icon name="warn" size={15} />
            {error}
          </p>
        )}
      </section>
    </main>
  )
}
