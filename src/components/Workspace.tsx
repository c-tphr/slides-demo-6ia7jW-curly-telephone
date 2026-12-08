import { useEffect, useMemo, useRef, useState } from 'react'
import { displayIndex, type DeckState, type WorkingSlide } from '../model'
import { copyMarkdown, exportService } from '../services/export'
import { omissions, translationService } from '../services/translation'
import { DiagramEditor, Editable, SourceSlide, TargetSlide, type FocusLinks } from './Slides'
import { Icon } from './Icon'
import { Switch } from './Triage'
import { Dialog } from './Dialog'
import { SaveIndicator } from './SaveIndicator'
import type { SaveStatus } from '../useDraftSave'
import { ReviewControls } from '../review/ReviewControls'
import {
  editFileReview,
  feedbackFor,
  newRevision,
  type FileReview,
  type ReviewSegment,
  type RevisionStamp,
} from '../review/model'
import { segmentId, setSlideText, slideSegments } from '../services/slideSegments'

type Props = {
  deck: DeckState
  change: (deck: DeckState) => void
  saveStatus: SaveStatus
  retrySave: () => void
  library: () => void
  triage: () => void
  toast: (s: string) => void
}
export function Workspace({ deck, change, saveStatus, retrySave, library, triage, toast }: Props) {
  const [i, setI] = useState(0),
    [rail, setRail] = useState(true),
    [sync, setSync] = useState(true)
  const [hover, setHover] = useState<string[]>([]),
    [focus, setFocus] = useState<string[]>([])
  const [mode, setMode] = useState('auto'),
    [override, setOverride] = useState<boolean | null>(null)
  const [dialog, setDialog] = useState<'markdown' | 'source' | 'target' | null>(null),
    [diagram, setDiagram] = useState<string | null>(null),
    [generating, setGenerating] = useState(false)
  const [running, setRunning] = useState(false)
  const [activeId, setActiveId] = useState('')
  const [jump, setJump] = useState<{ id: string; version: number } | null>(null)
  const editSession = useRef<{ id: string; stamp: RevisionStamp } | null>(null)
  const segments = useMemo(() => slideSegments(deck), [deck.slides])
  const segmentById = useMemo(() => new Map(segments.map((s) => [s.id, s])), [segments])
  const reviewed = useMemo(
    () => new Set(feedbackFor(deck.review, segments).map((entry) => entry.segment.id)),
    [deck.review, segments]
  )
  const slide = deck.slides[i],
    total = deck.slides.length,
    count = omissions(deck)
  const hasNotes = deck.slides.some((s) => s.speakerNotes.zh || s.speakerNotes.en)
  const empty = !slide.speakerNotes.zh && !slide.speakerNotes.en
  const expanded = override ?? (mode === 'show' || (mode === 'auto' && !empty))
  const edited = slide.notesEdited || slide.targetBlocks.some((b) => b.isEdited)
  const idx = (n: number) => {
    setI(Math.max(0, Math.min(total - 1, n)))
    setActiveId('')
    editSession.current = null
    setHover([])
    setFocus([])
    setOverride(null)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        document.querySelector('dialog[open]') ||
        (e.target instanceof HTMLElement &&
          e.target.closest('[contenteditable],input,textarea,select,[role="switch"]'))
      )
        return
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        idx(i + (e.key === 'ArrowRight' ? 1 : -1))
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [i, total])
  const links: FocusLinks = {
    active: sync ? (focus.length ? focus : hover) : [],
    hover: setHover,
    focus: setFocus,
  }
  function replace(next: WorkingSlide) {
    change({ ...deck, slides: deck.slides.map((s) => (s.index === next.index ? next : s)) })
  }
  function applySegment(id: string, value: string, review: FileReview) {
    const segment = segmentById.get(id)
    if (!segment) return
    change({
      ...deck,
      review,
      slides: deck.slides.map((s) =>
        s.index === segment.slide ? setSlideText(s, segment, value) : s
      ),
    })
  }
  function update(id: string, value: string) {
    const segment = segmentById.get(id)
    if (!segment || segment.target === value) return
    let stamp: RevisionStamp | undefined
    if (deck.review.tracking) {
      const session = editSession.current
      if (!session || session.id !== id || session.stamp.author !== deck.review.author) {
        editSession.current = { id, stamp: newRevision(deck.review.author) }
      }
      stamp = editSession.current!.stamp
    }
    applySegment(id, value, editFileReview(deck.review, segment, value, stamp))
  }
  function reveal(item: ReviewSegment) {
    const segment = segmentById.get(item.id)
    if (!segment) return
    setDialog(null)
    setDiagram(null)
    idx(segment.slide - 1)
    if (segment.field === 'notes') setOverride(true)
    setActiveId(segment.id)
    setJump((prior) => ({ id: segment.id, version: (prior?.version ?? 0) + 1 }))
  }
  useEffect(() => {
    if (!jump) return
    const frame = requestAnimationFrame(() => {
      const el = document.querySelector<HTMLElement>(
        '[data-review-id="' + CSS.escape(jump.id) + '"]'
      )
      el?.focus({ preventScroll: true })
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    })
    return () => cancelAnimationFrame(frame)
  }, [jump])
  const reviewControls = (
    <ReviewControls
      review={deck.review}
      segments={segments}
      choices={segments.filter((s) => s.slide === slide.index)}
      activeId={activeId}
      onChange={(review) => {
        editSession.current = null
        change({ ...deck, review })
      }}
      onJump={reveal}
      onDecide={(segment, value, review) => {
        editSession.current = null
        applySegment(segment.id, value, review)
      }}
    />
  )
  function resolve(id: string, a: 'inserted' | 'dismissed') {
    replace(translationService.resolve(slide, id, a))
    setHover([])
    setFocus([])
    toast(
      a === 'inserted'
        ? 'Translation inserted. Coverage check resolved.'
        : 'Shape dismissed as decorative.'
    )
  }
  function vlm(on: boolean) {
    replace(translationService.reprocess(slide, on))
    setRunning(true)
    setTimeout(() => setRunning(false), 420)
    toast(
      on
        ? 'SI Vision applied to slide ' + slide.index + '.'
        : 'Standard reading order restored on slide ' + slide.index + '.'
    )
  }
  const markdown = () => exportService.toMarkdown(deck)
  async function copy() {
    try {
      await copyMarkdown(markdown())
      toast('Clean Markdown copied to clipboard.')
    } catch (e) {
      setDialog('markdown')
      toast((e as Error).message)
    }
  }
  async function download() {
    setGenerating(true)
    try {
      await exportService.toPptx(deck)
      toast('Rebuilt PowerPoint downloaded.')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'PowerPoint export could not finish.')
    } finally {
      setGenerating(false)
    }
  }
  const props = {
    slide,
    deck,
    links,
    update,
    resolve,
    segments: segmentById,
    reviewed,
    editDiagram: setDiagram,
  }
  const currentDiagram = slide.targetBlocks.find((b) => b.id === diagram)
  const paneNav = (side: string) => (
    <div className="pane-nav" role="group" aria-label={side + ' slide controls'}>
      <button disabled={!i} aria-label={'Previous ' + side + ' slide'} onClick={() => idx(i - 1)}>
        <Icon name="left" size={15} />
      </button>
      <span>
        {displayIndex(i + 1)} / {displayIndex(total)}
      </span>
      <button
        disabled={i === total - 1}
        aria-label={'Next ' + side + ' slide'}
        onClick={() => idx(i + 1)}
      >
        <Icon name="right" size={15} />
      </button>
      <button
        aria-label={'Enlarge ' + side + ' slide'}
        onClick={() => setDialog(side as 'source' | 'target')}
      >
        <Icon name="expand" size={14} />
      </button>
    </div>
  )
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="workspace"
      onFocusCapture={(event) => {
        const id = (event.target as HTMLElement).closest<HTMLElement>('[data-review-id]')?.dataset
          .reviewId
        if (id) {
          setActiveId(id)
          editSession.current = null
        }
      }}
    >
      <div className="workspace-head">
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <button onClick={library}>Deck library</button>
          <Icon name="right" size={12} />
          <button onClick={triage}>Slide triage</button>
          <Icon name="right" size={12} />
          <span aria-current="page">Translation workspace</span>
        </nav>
        <div className="workspace-title">
          <h1>{deck.titleEn}</h1>
          <div className="workspace-flags">
            {count > 0 && (
              <span className="warning-pill">
                <Icon name="warn" size={14} />
                {count} unreviewed omission{count === 1 ? '' : 's'}
              </span>
            )}
            {!hasNotes && (
              <span className="status-pill">
                <Icon name="notes" size={13} />
                No speaker notes
              </span>
            )}
            <SaveIndicator saveStatus={saveStatus} retrySave={retrySave} />
          </div>
        </div>
      </div>
      <div className="workspace-bar">
        <div className="view-tools" role="group" aria-label="View controls">
          <button
            className="button compact"
            aria-label={rail ? 'Collapse thumbnail rail' : 'Expand thumbnail rail'}
            aria-expanded={rail}
            onClick={() => setRail(!rail)}
          >
            <Icon name="panel" size={16} />
            <span>Slides</span>
          </button>
          <div className="switch-label sync-switch">
            <Switch on={sync} onClick={() => setSync(!sync)} label="Sync highlighting">
              Sync highlighting
            </Switch>
          </div>
        </div>
        {reviewControls}
        <div className="export-row" role="group" aria-label="Export controls">
          <div className="markdown-tools">
            <button className="button compact" onClick={() => setDialog('markdown')}>
              <Icon name="code" size={15} />
              Inspect Markdown
            </button>
            <button
              className="button compact copy-markdown"
              aria-label="Copy Clean Markdown"
              title="Copy Clean Markdown"
              onClick={() => void copy()}
            >
              <Icon name="copy" size={14} />
              <span>Copy Clean Markdown</span>
            </button>
          </div>
          <button
            className="button primary compact"
            aria-busy={generating}
            onClick={() => {
              if (!generating) void download()
            }}
          >
            <Icon name="download" size={15} />
            {generating ? 'Building .pptx…' : 'Download .pptx'}
          </button>
        </div>
      </div>
      <div className={'workspace-grid' + (rail ? '' : ' rail-hidden')}>
        {rail && (
          <aside className="rail" aria-label="Slide thumbnails">
            <div className="rail-heading">
              Slides<span>{displayIndex(total)}</span>
            </div>
            <div className="rail-items">
              {deck.slides.map((s, j) => (
                <button
                  key={s.index}
                  className={'rail-slide' + (i === j ? ' selected' : '')}
                  aria-current={i === j ? 'page' : undefined}
                  aria-label={'Slide ' + s.index + ' of ' + total + ', ' + s.titleEn}
                  aria-description={
                    [
                      s.dropAlerts.some((a) => a.status === 'unresolved') && 'Unreviewed omission',
                      s.vlmApplied && 'SI Vision applied',
                      (s.speakerNotes.zh || s.speakerNotes.en) && 'Speaker notes',
                    ]
                      .filter(Boolean)
                      .join(', ') || undefined
                  }
                  onClick={() => idx(j)}
                >
                  <SourceSlide deck={deck} slide={s} mini />
                  <div className="rail-state">
                    <span>
                      {s.index} / {total}
                    </span>
                    <div>
                      {s.dropAlerts.some((a) => a.status === 'unresolved') && (
                        <span
                          className="amber-dot"
                          title="Unreviewed omission"
                          aria-label="Unreviewed omission"
                        >
                          !
                        </span>
                      )}
                      {s.vlmApplied && (
                        <span className="vlm-icon" title="SI Vision applied">
                          SI Vision
                        </span>
                      )}
                      {(s.speakerNotes.zh || s.speakerNotes.en) && (
                        <span title="Speaker notes" aria-label="Speaker notes">
                          <Icon name="notes" size={12} />
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </aside>
        )}
        <div className="workarea">
          <section className="comparison-tray" aria-labelledby="current-slide-title">
            <div className="current-heading">
              <div>
                <span className="small-label">Slide {displayIndex(i + 1)}</span>
                <h2 id="current-slide-title">{slide.titleEn}</h2>
              </div>
              <div className="button-row">
                {edited && (
                  <span className="edited-pill">
                    <Icon name="edit" size={12} />
                    Edited
                  </span>
                )}
                {slide.vlmApplied && (
                  <button className="text-button subdued" onClick={() => vlm(false)}>
                    Use standard layout
                  </button>
                )}
                <button
                  className="button compact vlm-button"
                  disabled={running}
                  onClick={() => vlm(true)}
                >
                  <Icon name="focus" size={15} />
                  {running
                    ? 'Applying…'
                    : slide.vlmApplied
                      ? 'Re-run SI Vision'
                      : 'Run SI Vision on slide'}
                </button>
              </div>
            </div>
            <div className="pane-pair">
              <section className="pane">
                <div className="pane-heading">
                  <span className="lang-chip" aria-hidden="true">
                    文
                  </span>
                  <h3>Chinese source</h3>
                  {paneNav('source')}
                </div>
                <div className="pane-document">
                  <SourceSlide key={i} deck={deck} slide={slide} links={links} />
                </div>
                <div className="pane-foot">
                  <Icon name="lock" size={13} />
                  Original Chinese
                </div>
              </section>
              <section className="pane">
                <div className="pane-heading">
                  <span className="lang-chip en" aria-hidden="true">
                    Aa
                  </span>
                  <h3>English translation</h3>
                  {paneNav('target')}
                </div>
                <div className="pane-document">
                  <TargetSlide key={i + ':' + (jump?.version ?? 0)} {...props} />
                </div>
                <div className="pane-foot">
                  <Icon name="edit" size={13} />
                  Click text to edit
                  {slide.vlmApplied && <span className="vlm-state">SI Vision applied</span>}
                </div>
              </section>
            </div>
          </section>
          {hasNotes && (
            <section className={'notes-tray' + (expanded ? ' expanded' : '')}>
              <div className="notes-head">
                <button onClick={() => setOverride(!expanded)} aria-expanded={expanded}>
                  <Icon name="notes" size={15} />
                  <strong>Speaker Notes</strong>
                  <span>
                    {!expanded
                      ? empty
                        ? 'Empty on this slide · Expand'
                        : 'Collapsed · Expand'
                      : ''}
                  </span>
                  <Icon name={expanded ? 'down' : 'right'} size={13} />
                </button>
                <label>
                  <span className="sr-only">Speaker notes visibility</span>
                  <select
                    aria-label="Speaker notes visibility"
                    value={mode}
                    onChange={(e) => {
                      setMode(e.target.value)
                      setOverride(null)
                    }}
                  >
                    <option value="auto">Auto-hide empty</option>
                    <option value="show">Always show</option>
                    <option value="hide">Always hide</option>
                  </select>
                </label>
              </div>
              {expanded && (
                <div className="notes-body">
                  <div>
                    <span className="small-label">Chinese source</span>
                    <p
                      lang="zh-CN"
                      className={markedNotes(links)}
                      data-source-shape-id={'s' + slide.index + '_notes'}
                      onMouseEnter={() => links.hover(['s' + slide.index + '_notes'])}
                      onMouseLeave={() => links.hover([])}
                    >
                      {slide.speakerNotes.zh || '—'}
                    </p>
                  </div>
                  <div>
                    <span className="small-label">English translation</span>
                    <Editable
                      key={i}
                      label="English speaker notes"
                      value={slide.speakerNotes.en}
                      ids={['s' + slide.index + '_notes']}
                      links={links}
                      reviewId={segmentId('s' + slide.index + '_notes', 'notes')}
                      hasFeedback={reviewed.has(segmentId('s' + slide.index + '_notes', 'notes'))}
                      onEdit={(value) =>
                        update(segmentId('s' + slide.index + '_notes', 'notes'), value)
                      }
                    />
                  </div>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
      <nav className="work-navigation" aria-label="Slide navigation">
        <button className="button compact" disabled={!i} onClick={() => idx(i - 1)}>
          <Icon name="left" size={15} />
          Previous
        </button>
        <span>
          Slide {i + 1} of {total}
        </span>
        <button className="button compact" disabled={i === total - 1} onClick={() => idx(i + 1)}>
          Next
          <Icon name="right" size={15} />
        </button>
      </nav>
      {dialog === 'markdown' && (
        <Dialog title="Inspect Markdown" wide onClose={() => setDialog(null)}>
          <div className="markdown-info">
            <span>{total} slides · Obsidian-compatible Markdown</span>
            <button className="button compact" onClick={() => void copy()}>
              <Icon name="copy" size={14} />
              Copy Clean Markdown
            </button>
          </div>
          <pre className="markdown-preview" tabIndex={0}>
            {markdown()}
          </pre>
        </Dialog>
      )}
      {(dialog === 'source' || dialog === 'target') && (
        <Dialog
          title={
            (dialog === 'source' ? 'Source slide' : 'English translation') +
            ' · ' +
            (i + 1) +
            ' / ' +
            total
          }
          wide
          onClose={() => setDialog(null)}
        >
          {dialog === 'source' ? (
            <SourceSlide deck={deck} slide={slide} links={links} />
          ) : (
            <>
              {reviewControls}
              <TargetSlide {...props} />
            </>
          )}
        </Dialog>
      )}
      {currentDiagram && (
        <DiagramEditor
          block={currentDiagram}
          onSave={(code) => {
            update(segmentId(currentDiagram.id, 'diagram'), code)
            setDiagram(null)
            toast('Mermaid diagram updated.')
          }}
          onClose={() => setDiagram(null)}
        />
      )}
    </main>
  )
}
function markedNotes(links: FocusLinks) {
  return links.active.some((id) => id.endsWith('_notes')) ? 'linked' : ''
}
