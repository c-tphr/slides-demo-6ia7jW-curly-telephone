import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { Dialog } from '../components/Dialog'
import { Switch } from '../components/Triage'
import { SaveIndicator } from '../components/SaveIndicator'
import type { SaveStatus } from '../useDraftSave'
import { copyMarkdown } from '../services/export'
import type { DocBlock, DocState, DocumentData, LiveBlock, ViewportMode } from './model'
import {
  changeBoundary,
  segmentsOf,
  docTranslationService,
  identicalMatches,
  replaceSegments,
  type Boundary,
  type Segment,
} from './services'
import { issuesFor, resolveIssue, type Issue } from './qa'
import { toMarkdown, toDocx } from './export'
import { DocumentPage, type PageActions, type Selection } from './Pages'
import { ReviewerPanel, ReviewerCommentDialog, type CommentAnchor } from './ReviewerPanel'
import {
  addReviewerComment,
  decideRevision,
  newRevision,
  reviewEntries,
  type ReviewEntry,
  type RevisionStamp,
} from './review'
import { Inline, placeCaret } from './Inline'
import { SourcePaper } from './Paper'

interface Props {
  doc: DocumentData
  state: DocState
  change: (state: DocState) => void
  back: () => void
  triage: () => void
  toast: (message: string) => void
  saveStatus: SaveStatus
  retrySave: () => void
  suppress: boolean
  setSuppress: (v: boolean) => void
}
type Proposal = { source: string; before: string; after: string; matches: Segment[] }
export function Workspace({
  doc,
  state,
  change,
  back,
  triage,
  toast,
  saveStatus,
  retrySave,
  suppress,
  setSuppress,
}: Props) {
  const [page, setPage] = useState(state.pages[0]),
    [mode, setMode] = useState<ViewportMode>('continuous')
  const [rail, setRail] = useState(() => window.innerWidth > 800),
    [tab, setTab] = useState('Outline')
  const [sync, setSync] = useState(true),
    [fade, setFade] = useState(true)
  const [active, setActive] = useState<Selection | null>(null),
    [hover, setHover] = useState<Selection | null>(null)
  const [issueId, setIssueId] = useState(''),
    [qaOpen, setQaOpen] = useState(false)
  const [inspect, setInspect] = useState(false),
    [includeComments, setIncludeComments] = useState(true),
    [downloading, setDownloading] = useState(false)
  const [proposal, setProposal] = useState<Proposal | null>(null),
    [skip, setSkip] = useState(false)
  const [trayMode, setTrayMode] = useState('auto'),
    [trayOverride, setTrayOverride] = useState<boolean | null>(null),
    [noteId, setNoteId] = useState('')
  const [reviewPanel, setReviewPanel] = useState<string | null>(null),
    [composer, setComposer] = useState<{ page: number; anchor: CommentAnchor | null } | null>(null)
  const selectedQuote = useRef<CommentAnchor | null>(null),
    lastEdited = useRef<CommentAnchor | null>(null),
    stamp = useRef<RevisionStamp>()
  const feedback = useMemo(() => reviewEntries(state), [state])
  const [undoLabel, setUndoLabel] = useState(''),
    [boundaryNotice, setBoundaryNotice] = useState('')
  const sourcePane = useRef<HTMLDivElement>(null),
    targetPane = useRef<HTMLDivElement>(null)
  const latest = useRef(state),
    start = useRef<DocState | null>(null),
    history = useRef<{ state: DocState; label: string }[]>([])
  const programScroll = useRef(new WeakMap<HTMLElement, number>()),
    navRaf = useRef(0)
  const pageRef = useRef(page)
  pageRef.current = page
  latest.current = state
  const issues = useMemo(() => issuesFor(state), [state]),
    pageIssues = issues.filter((q) => q.pageNumber === page)
  const notes = state.comments.filter((c) => c.pageNumber === page),
    note = notes.find((c) => c.id === noteId) ?? notes[0]
  const trayOpen = trayMode === 'show' || (trayMode === 'auto' && (trayOverride ?? !!notes.length))
  const renderedPages = mode === 'continuous' ? state.pages : [page]
  const vision = state.options.vlmPages.includes(page),
    pageIndex = state.pages.indexOf(page)
  useEffect(() => () => cancelAnimationFrame(navRaf.current), [])
  function apply(next: DocState) {
    setBoundaryNotice('')
    latest.current = next
    change(next)
  }
  function remember(previous: DocState, label: string) {
    history.current = [...history.current.slice(-29), { state: previous, label }]
    setUndoLabel(label)
  }
  function update(next: DocState, label: string) {
    remember(latest.current, label)
    apply(next)
  }
  function undo() {
    const snapshot = history.current.pop()
    if (snapshot) {
      start.current = null
      apply({ ...snapshot.state, reviewer: latest.current.reviewer })
      setActive(null)
      setHover(null)
      setBoundaryNotice('')
      setIssueId('')
      setUndoLabel(history.current.at(-1)?.label ?? '')
      toast('Undid ' + snapshot.label + '.')
    }
  }
  function activatePage(n: number) {
    if (pageRef.current === n) return
    pageRef.current = n
    setPage(n)
    setTrayOverride(null)
    setNoteId('')
    setIssueId('')
  }
  function setScroll(el: HTMLElement, y: number) {
    const target = Math.max(0, Math.min(y, el.scrollHeight - el.clientHeight))
    if (Math.abs(el.scrollTop - target) > 0.5) {
      el.scrollTop = target
      programScroll.current.set(el, el.scrollTop)
    }
  }
  function jump(n: number, blockId?: string) {
    activatePage(n)
    setHover(null)
    setActive(null)
    setQaOpen(false)
    cancelAnimationFrame(navRaf.current)
    navRaf.current = requestAnimationFrame(() => {
      for (const pane of [sourcePane.current, targetPane.current]) {
        if (!pane) continue
        const selector = blockId
          ? '[data-block-id="' + CSS.escape(blockId) + '"]'
          : '[data-page-number="' + n + '"]'
        const el =
          pane.querySelector<HTMLElement>(selector) ??
          pane.querySelector<HTMLElement>('[data-page-number="' + n + '"]')
        if (el)
          setScroll(
            pane,
            pane.scrollTop +
              el.getBoundingClientRect().top -
              pane.getBoundingClientRect().top -
              (blockId ? 18 : 0)
          )
      }
    })
  }
  function select(b: DocBlock, ids: string[], targetId?: string) {
    activatePage(b.pageNumber)
    setActive({ blockId: b.id, ids, targetId })
    if (targetId) {
      const item = segmentsOf(latest.current.blocks.find((x) => x.id === b.id)!).find(
        (s) => s.id === targetId
      )
      if (item) lastEdited.current = { blockId: b.id, targetId, quote: item.en, offset: 0 }
    }
    setHover(null)
    const live = latest.current.blocks.find((x) => x.id === b.id)
    const hits = live?.targetSentences.filter((s) =>
      targetId ? s.id === targetId : s.sourceSentenceIds.some((id) => ids.includes(id))
    )
    const anchored = state.comments.find(
      (c) =>
        c.blockId === b.id &&
        hits?.some((s) => s.id === c.targetSentenceId || s.commentIds?.includes(c.id))
    )
    if (anchored) {
      setNoteId(anchored.id)
      if (trayMode === 'auto') setTrayOverride(true)
    }
    const other = targetId ? sourcePane.current : targetPane.current
    const selector = targetId
      ? '[data-source-sentence="' + CSS.escape(ids[0] ?? '') + '"]'
      : '[data-target-sentence="' + CSS.escape(hits?.[0]?.id ?? ids[0] ?? '') + '"]'
    const peer =
      other?.querySelector<HTMLElement>(selector) ??
      other?.querySelector<HTMLElement>('[data-block-id="' + CSS.escape(b.id) + '"]')
    if (peer && other) {
      const bounds = other.getBoundingClientRect(),
        r = peer.getBoundingClientRect()
      if (r.bottom < bounds.top + 9 || r.top > bounds.bottom - 8)
        setScroll(other, other.scrollTop + r.top - bounds.top - 22)
    }
  }
  function scroll(from: HTMLDivElement) {
    const expected = programScroll.current.get(from)
    programScroll.current.delete(from)
    if (expected !== undefined && Math.abs(expected - from.scrollTop) < 2) return
    const to = from === sourcePane.current ? targetPane.current : sourcePane.current
    if (!to) return
    const top = from.getBoundingClientRect().top + 12
    const sections = Array.from(from.querySelectorAll<HTMLElement>('[data-page-number]'))
    const current =
      sections.find((el) => el.getBoundingClientRect().bottom > top) ?? sections.at(-1)
    if (!current) return
    activatePage(Number(current.dataset.pageNumber))
    const anchors = Array.from(current.querySelectorAll<HTMLElement>('[data-block-id]'))
    const anchor = anchors.find(
      (el) =>
        el.getBoundingClientRect().bottom > top &&
        to.querySelector('[data-block-id="' + CSS.escape(el.dataset.blockId!) + '"]')
    )
    const peer =
      anchor &&
      to.querySelector<HTMLElement>('[data-block-id="' + CSS.escape(anchor.dataset.blockId!) + '"]')
    if (from.scrollTop <= 1) {
      setScroll(to, 0)
      return
    }
    if (from.scrollTop + from.clientHeight >= from.scrollHeight - 1) {
      setScroll(to, to.scrollHeight)
      return
    }
    if (anchor && peer) {
      const bounds = anchor.getBoundingClientRect(),
        r = peer.getBoundingClientRect()
      const progress = Math.max(-36, top - bounds.top) / Math.max(1, bounds.height)
      setScroll(
        to,
        to.scrollTop + r.top - to.getBoundingClientRect().top + progress * r.height - 12
      )
    }
  }
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (
        (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable],dialog') ||
        document.querySelector('dialog[open]')
      )
        return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        undo()
      } else if (mode === 'page_by_page' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const n = state.pages[pageIndex + (e.key === 'ArrowRight' ? 1 : -1)]
        if (n) {
          e.preventDefault()
          jump(n)
        }
      }
    }
    function outside(e: PointerEvent) {
      if (
        !(e.target as HTMLElement)?.closest(
          '[data-block-id],.doc-comments,.doc-undo,.doc-review-toolbar,dialog'
        )
      ) {
        setActive(null)
        setHover(null)
      }
    }
    document.addEventListener('keydown', keys)
    document.addEventListener('pointerdown', outside)
    return () => {
      document.removeEventListener('keydown', keys)
      document.removeEventListener('pointerdown', outside)
    }
  })
  function captureQuote() {
    const selection = window.getSelection()
    if (!selection?.rangeCount) return
    const element =
      selection.anchorNode?.parentElement?.closest<HTMLElement>('[data-target-sentence]')
    if (!element || !targetPane.current?.contains(element)) return
    if (selection.isCollapsed || !element.contains(selection.focusNode)) {
      selectedQuote.current = null
      return
    }
    const range = selection.getRangeAt(0),
      prefix = range.cloneRange()
    prefix.selectNodeContents(element)
    prefix.setEnd(range.startContainer, range.startOffset)
    const block = element.closest<HTMLElement>('[data-block-id]')
    if (block)
      selectedQuote.current = {
        blockId: block.dataset.blockId!,
        targetId: element.dataset.targetSentence!,
        quote: range.toString(),
        offset: prefix.toString().length,
      }
  }
  useEffect(() => {
    document.addEventListener('selectionchange', captureQuote)
    return () => document.removeEventListener('selectionchange', captureQuote)
  }, [])
  function addComment(id?: string) {
    const targetId = id ?? active?.targetId ?? lastEdited.current?.targetId
    const block = latest.current.blocks.find(
      (b) => b.pageNumber === page && !b.dismissed && segmentsOf(b).some((s) => s.id === targetId)
    )
    const segment = block && segmentsOf(block).find((s) => s.id === targetId)
    const selected = selectedQuote.current
    const anchor =
      segment && block
        ? selected?.targetId === segment.id &&
          segment.en.slice(selected.offset, selected.offset! + selected.quote.length) ===
            selected.quote
          ? selected
          : { blockId: block.id, targetId: segment.id, quote: segment.en, offset: 0 }
        : null
    setComposer({ page, anchor })
  }
  function revealFeedback(entry: ReviewEntry) {
    setReviewPanel(null)
    jump(entry.page, entry.blockId)
    requestAnimationFrame(() => {
      const el = targetPane.current?.querySelector<HTMLElement>(
        '[data-target-sentence="' + CSS.escape(entry.targetId) + '"]'
      )
      el?.focus({ preventScroll: true })
      if (el && targetPane.current) {
        const pane = targetPane.current
        const top = el.getBoundingClientRect().top - pane.getBoundingClientRect().top
        if (top < 0 || top > pane.clientHeight - 50) setScroll(pane, pane.scrollTop + top - 25)
      }
    })
  }
  function finish(s: Segment, before: string, after: string) {
    if (before === after) {
      start.current = null
      return
    }
    const old = start.current
    if (old) remember(old, 'sentence edit')
    start.current = null
    if (suppress || !after.trim() || !old) return
    const matches = identicalMatches(old, s, before)
    if (matches.length) {
      setSkip(false)
      setProposal({ source: s.zh, before, after, matches })
    }
  }
  function propagate(yes: boolean) {
    if (!proposal) return
    if (yes) {
      update(
        replaceSegments(latest.current, new Set(proposal.matches.map((s) => s.id)), proposal.after),
        'batch edit'
      )
      toast('Updated ' + proposal.matches.length + ' identical segments.')
    }
    if (skip) setSuppress(true)
    setProposal(null)
  }
  function boundary(b: LiveBlock, id: string, op: Boundary, off: number) {
    const result = changeBoundary(latest.current, b.id, id, op, off)
    if (!result) {
      if (op === 'split') toast('Place the cursor inside the sentence to split it.')
      return
    }
    if (start.current && latest.current !== start.current) remember(start.current, 'sentence edit')
    start.current = null
    update(result.state, op === 'split' ? 'sentence split' : 'sentence merge')
    setBoundaryNotice(op === 'split' ? 'Sentence split' : 'Sentences merged')
    requestAnimationFrame(() => {
      const el = targetPane.current?.querySelector<HTMLElement>(
        '[data-target-sentence="' + CSS.escape(result.focusId) + '"]'
      )
      el?.focus({ preventScroll: true })
      if (el) placeCaret(el, op === 'split' ? 0 : (el.textContent?.length ?? 0))
    })
  }
  function resolve(issue: Issue, dismiss = false, custom?: string) {
    update(resolveIssue(latest.current, issue, dismiss, custom), 'review decision')
    setIssueId('')
    setActive(null)
  }
  function jumpNote(index: number) {
    const b = state.blocks.find((b) => b.footnoteIndex === index)
    if (b) {
      jump(b.pageNumber, b.id)
      setActive({ blockId: b.id, ids: b.sourceSentences.map((s) => s.id) })
    }
  }
  function runVision() {
    const o = state.options
    update(
      docTranslationService.translateDocument(
        doc.id,
        { ...o, vlmPages: vision ? o.vlmPages.filter((n) => n !== page) : [...o.vlmPages, page] },
        latest.current
      ),
      'SI Vision change'
    )
    setActive(null)
    setHover(null)
    setIssueId('')
    toast(
      vision
        ? 'Showing the text-only translation of page ' + page + '.'
        : 'SI Vision applied to page ' + page + '.'
    )
  }
  const actions: PageActions = {
    active,
    hover,
    sync,
    fade,
    select,
    addComment,
    openFeedback: setReviewPanel,
    setHover,
    begin: () => {
      start.current = latest.current
      stamp.current = newRevision(latest.current.reviewer.author)
    },
    edit: (id, text) => {
      const initial = start.current
      const initialItem = initial?.blocks.flatMap(segmentsOf).find((s) => s.id === id)
      // Preserve other authors' runs between separate caret edits in the same session.
      // Returning to the exact starting text also restores its original annotations.
      if (initial && initialItem?.en === text) apply(initial)
      else apply(replaceSegments(latest.current, new Set([id]), text, stamp.current))
    },
    finish,
    cancel: () => {
      if (start.current) apply(start.current)
      start.current = null
    },
    boundary,
    jumpNote,
    issueId,
    openIssue: setIssueId,
    resolve,
  }
  async function copy() {
    try {
      await copyMarkdown(toMarkdown(latest.current, { includeComments }))
      toast(
        'Clean Markdown copied.' +
          (issues.length ? ' ' + issues.length + ' unresolved checks.' : '')
      )
    } catch (e) {
      toast((e as Error).message)
      setInspect(true)
    }
  }
  async function download() {
    setDownloading(true)
    try {
      const blob = await toDocx(latest.current, { includeComments }),
        url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = doc.titleEn + '.docx'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30000)
      toast(
        'Word document downloaded.' +
          (issues.length ? ' ' + issues.length + ' unresolved checks.' : '')
      )
    } catch (e) {
      toast('Could not export the Word document. ' + (e as Error).message)
    } finally {
      setDownloading(false)
    }
  }
  function revealNote() {
    if (!note) return
    jump(note.pageNumber, note.blockId)
    const b = state.blocks.find((b) => b.id === note.blockId),
      s = b?.targetSentences.find(
        (s) => s.id === note.targetSentenceId || s.commentIds?.includes(note.id)
      )
    if (s) setActive({ blockId: note.blockId, ids: s.sourceSentenceIds, targetId: s.id })
  }
  function badges(pages: number[], sectionId?: string) {
    const count = state.comments.filter(
      (c) =>
        pages.includes(c.pageNumber) &&
        (!sectionId || state.blocks.find((b) => b.id === c.blockId)?.sectionId === sectionId)
    ).length
    return (
      <span className="doc-rail-badges">
        {issues.some(
          (q) => pages.includes(q.pageNumber) && (!sectionId || q.sectionId === sectionId)
        ) && <i className="doc-amber-dot" aria-label="Unresolved checks" />}
        {pages.some((p) => state.options.vlmPages.includes(p)) && <Icon name="focus" size={12} />}
        {!!count && (
          <span aria-label={count + ' comments'}>
            <Icon name="notes" size={12} /> {count}
          </span>
        )}
      </span>
    )
  }
  return (
    <main id="main-content" tabIndex={-1} className="doc-workspace page-shell">
      <nav className="breadcrumb" aria-label="Breadcrumb">
        <button onClick={back}>Document library</button>
        <Icon name="right" size={12} />
        <button onClick={triage}>Document triage</button>
        <Icon name="right" size={12} />
        <span aria-current="page">Translation workspace</span>
      </nav>
      <div className="workspace-title">
        <h1>{doc.titleEn}</h1>
        <div className="workspace-flags">
          {!state.comments.length && (
            <span className="status-pill">
              <Icon name="notes" size={13} />
              No source comments
            </span>
          )}
          <SaveIndicator saveStatus={saveStatus} retrySave={retrySave} />
        </div>
      </div>
      <div className="workspace-bar doc-workbar">
        <div className="doc-tools">
          <div className="view-tools" aria-label="Viewport mode">
            {(['continuous', 'page_by_page'] as const).map((m) => (
              <button
                key={m}
                className="button compact"
                aria-pressed={m === mode}
                onClick={() => {
                  setMode(m)
                  jump(page)
                }}
              >
                {m === 'continuous' ? 'Continuous Scroll' : 'Page-by-Page'}
              </button>
            ))}
          </div>
          <Switch label="Sync Highlighting" on={sync} onClick={() => setSync(!sync)}>
            Sync Highlighting
          </Switch>
          <Switch label="Focus Fade" on={fade} onClick={() => setFade(!fade)}>
            Focus Fade
          </Switch>
        </div>
        <div className="doc-tools">
          <div className="markdown-tools">
            <button className="button compact" onClick={() => void copy()}>
              <Icon name="copy" size={14} />
              Copy Clean Markdown
            </button>
            <button className="button compact" onClick={() => setInspect(true)}>
              <Icon name="code" size={15} />
              Inspect Markdown
            </button>
          </div>
          <div className="doc-export">
            <button
              className="button primary compact"
              disabled={downloading}
              onClick={() => void download()}
            >
              <Icon name="download" size={14} />
              {downloading ? 'Building Word file…' : 'Download .docx'}
            </button>
            <details>
              <summary aria-label="Word export options">
                <Icon name="down" size={13} />
              </summary>
              <label>
                <input
                  type="checkbox"
                  checked={includeComments}
                  onChange={(e) => setIncludeComments(e.target.checked)}
                />
                Include source comments
              </label>
            </details>
          </div>
        </div>
      </div>
      <div className="doc-stage">
        <header className="doc-stage-head">
          <div className="doc-tools">
            <button
              className="icon-button"
              aria-label={rail ? 'Collapse navigation rail' : 'Expand navigation rail'}
              aria-expanded={rail}
              onClick={() => setRail(!rail)}
            >
              <Icon name="panel" size={15} />
            </button>
            <span className="doc-pagination">
              Page {page} of {doc.pageCount}
            </span>
            <button
              className="icon-button"
              aria-label="Previous page"
              disabled={pageIndex <= 0}
              onClick={() => jump(state.pages[pageIndex - 1])}
            >
              <Icon name="left" size={14} />
            </button>
            <button
              className="icon-button"
              aria-label="Next page"
              disabled={pageIndex === state.pages.length - 1}
              onClick={() => jump(state.pages[pageIndex + 1])}
            >
              <Icon name="right" size={14} />
            </button>
          </div>
          <div className="doc-tools">
            <button className="button compact" aria-pressed={vision} onClick={runVision}>
              <Icon name="focus" size={13} />
              {vision ? 'SI Vision on' : 'Run SI Vision'}
            </button>
            <button
              className={pageIssues.length ? 'warning-pill' : 'button compact'}
              aria-expanded={qaOpen}
              onClick={() => setQaOpen(!qaOpen)}
            >
              <Icon name={pageIssues.length ? 'warn' : 'check'} size={13} />
              {pageIssues.length} review {pageIssues.length === 1 ? 'issue' : 'issues'}
              <Icon name="down" size={12} />
            </button>
            <button className="button compact doc-undo" disabled={!undoLabel} onClick={undo}>
              Undo
            </button>
          </div>
        </header>
        {qaOpen && (
          <div className="doc-qa-list">
            {pageIssues.length ? (
              pageIssues.map((q) => (
                <button
                  key={q.id}
                  onClick={() => {
                    jump(q.pageNumber, q.blockId)
                    setIssueId(q.id)
                  }}
                >
                  <Icon name="warn" size={13} />
                  {q.label}
                  <span>{q.offendingToken ?? q.zhSnippet}</span>
                  <Icon name="right" size={12} />
                </button>
              ))
            ) : (
              <p>All checks passed on this page.</p>
            )}
          </div>
        )}
        <div className={'doc-review-grid' + (rail ? ' with-rail' : '')}>
          {rail && (
            <aside className="doc-navigation" aria-label="Document navigation">
              <div className="doc-tabs">
                {['Outline', 'Pages'].map((t) => (
                  <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>
                    {t}
                  </button>
                ))}
              </div>
              <div className="doc-rail-scroll">
                {tab === 'Pages'
                  ? state.pages.map((n) => (
                      <button
                        key={n}
                        className="doc-page-tile"
                        aria-current={page === n ? 'page' : undefined}
                        aria-label={'Go to page ' + n}
                        onClick={() => jump(n)}
                      >
                        <SourcePaper doc={doc} page={n} mini />
                        <span>
                          {n} / {doc.pageCount}
                          {badges([n])}
                        </span>
                      </button>
                    ))
                  : state.sections.map((s) => {
                      const blocks = state.blocks.filter((b) => b.sectionId === s.id),
                        n = blocks[0].pageNumber
                      return (
                        <div className="doc-outline-group" key={s.id}>
                          <button
                            className="doc-outline-section"
                            aria-current={
                              blocks.some((b) => b.pageNumber === page) ? 'location' : undefined
                            }
                            onClick={() => jump(n, blocks[0].id)}
                          >
                            {s.titleEn}
                            {badges(
                              blocks.map((b) => b.pageNumber),
                              s.id
                            )}
                          </button>
                          {blocks
                            .filter(
                              (b) =>
                                b.type.startsWith('heading_') &&
                                b.targetSentences.length &&
                                !b.id.endsWith('_title') &&
                                b.targetSentences.map((t) => t.enText).join(' ') !== s.titleEn
                            )
                            .map((b) => (
                              <button
                                key={b.id}
                                className={'doc-sublevel ' + b.type}
                                onClick={() => jump(b.pageNumber, b.id)}
                              >
                                {b.targetSentences.map((t) => t.enText).join(' ')}
                              </button>
                            ))}
                        </div>
                      )
                    })}
              </div>
            </aside>
          )}
          {[true, false].map((source) => (
            <section
              className="doc-pane"
              key={String(source)}
              aria-label={source ? 'Chinese source document' : 'English translation'}
            >
              <header className="doc-pane-head">
                <div className="doc-pane-identity">
                  <span className="lang-chip">{source ? 'ZH' : 'EN'}</span>
                  <h2>{source ? 'Source document' : 'Translation'}</h2>
                </div>
                <span className="doc-pane-access">
                  <Icon name={source ? 'lock' : 'edit'} size={12} />
                  {source ? 'Read-only' : 'Editable'}
                </span>
                {!source && (
                  <div
                    className="doc-review-toolbar"
                    role="group"
                    aria-label="Translation review controls"
                  >
                    <button className="button compact" onClick={() => setReviewPanel('')}>
                      <Icon name="notes" size={14} />
                      Translation review
                      {feedback.length > 0 && (
                        <span className="doc-feedback-count">{feedback.length}</span>
                      )}
                    </button>
                    <Switch
                      label="Track my edits"
                      on={state.reviewer.tracking}
                      onClick={() =>
                        apply({
                          ...latest.current,
                          reviewer: {
                            ...latest.current.reviewer,
                            tracking: !latest.current.reviewer.tracking,
                          },
                        })
                      }
                    >
                      Track my edits
                    </Switch>
                    <button
                      className="button compact"
                      onPointerDown={captureQuote}
                      onClick={() => addComment()}
                    >
                      <Icon name="comment" size={14} />
                      Add comment
                    </button>
                  </div>
                )}
              </header>
              <div
                className="doc-scroll"
                tabIndex={0}
                aria-label={source ? 'Scroll source document' : 'Scroll translation'}
                data-pane={source ? 'source' : 'target'}
                ref={source ? sourcePane : targetPane}
                onScroll={(e) => scroll(e.currentTarget)}
              >
                {renderedPages.map((n) => (
                  <DocumentPage
                    key={n}
                    doc={doc}
                    state={state}
                    page={n}
                    actions={actions}
                    source={source}
                    issues={issues}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
      {!!state.comments.length && (
        <section className="notes-tray doc-comments">
          <header className="notes-head">
            <button
              aria-expanded={trayOpen}
              onClick={() => {
                setTrayMode('auto')
                setTrayOverride(!trayOpen)
              }}
            >
              <Icon name="notes" size={14} />
              <strong>Source review comments</strong>
              <span>
                {notes.length || 'None on this page'} · {trayOpen ? 'Collapse' : 'Expand'}
              </span>
            </button>
            <select
              aria-label="Review comments tray mode"
              value={trayMode}
              onChange={(e) => {
                setTrayMode(e.target.value)
                setTrayOverride(null)
              }}
            >
              <option value="auto">Auto-hide empty</option>
              <option value="show">Always show</option>
              <option value="hide">Always hide</option>
            </select>
          </header>
          {trayOpen &&
            (note ? (
              <>
                <div className="doc-comment-anchor">
                  {notes.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setNoteId(c.id)
                        jump(c.pageNumber, c.blockId)
                        const b = state.blocks.find((b) => b.id === c.blockId),
                          ts = b?.targetSentences.find((s) => s.id === c.targetSentenceId)
                        if (ts)
                          setActive({
                            blockId: c.blockId,
                            ids: ts.sourceSentenceIds,
                            targetId: ts.id,
                          })
                      }}
                    >
                      <Icon name="notes" size={12} />
                      {c.author} · {c.timestamp.slice(0, 10)} <span>“{c.quoteEn}”</span>
                    </button>
                  ))}
                </div>
                <div className="notes-body">
                  <div>
                    <span className="small-label">Original comment</span>
                    <p lang="zh-CN">{note.zhText}</p>
                  </div>
                  <div>
                    <span className="small-label">
                      Translated source comment{note.isEdited ? ' · Edited' : ''}
                    </span>
                    <p>
                      <Inline
                        id={note.id}
                        label={'Edit review comment by ' + note.author}
                        value={note.enText}
                        onStart={() => {
                          start.current = latest.current
                          revealNote()
                        }}
                        onInput={(v) =>
                          apply({
                            ...latest.current,
                            comments: latest.current.comments.map((c) =>
                              c.id === note.id ? { ...c, enText: v, isEdited: true } : c
                            ),
                          })
                        }
                        onFinish={(before, after) => {
                          if (start.current && before !== after)
                            remember(start.current, 'comment edit')
                          start.current = null
                        }}
                        onCancel={actions.cancel}
                      />
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="doc-no-comments">No review comments on this page.</p>
            ))}
        </section>
      )}
      <footer className="doc-workfoot">
        <span>
          <Icon name={issues.length ? 'warn' : 'check'} size={12} />
          {issues.length
            ? issues.length +
              ' unresolved document ' +
              (issues.length === 1 ? 'check' : 'checks') +
              ' · Export available'
            : 'All document checks passed'}
        </span>
      </footer>
      {boundaryNotice && (
        <div className="toast doc-undo" role="status">
          {boundaryNotice}
          <button className="text-button" onClick={undo}>
            Undo boundary action
          </button>
          <button aria-label="Dismiss boundary notice" onClick={() => setBoundaryNotice('')}>
            <Icon name="x" size={13} />
          </button>
        </div>
      )}
      {composer && !proposal && (
        <ReviewerCommentDialog
          state={state}
          page={composer.page}
          initial={composer.anchor}
          close={() => setComposer(null)}
          save={(anchor, text, author) => {
            update(
              addReviewerComment(
                latest.current,
                anchor.blockId,
                anchor.targetId,
                anchor.quote,
                text,
                author,
                anchor.offset
              ),
              'reviewer comment'
            )
            setComposer(null)
            toast('Reviewer comment added.')
          }}
        />
      )}
      {reviewPanel !== null && (
        <ReviewerPanel
          state={state}
          entries={feedback}
          filterId={reviewPanel}
          close={() => setReviewPanel(null)}
          jump={revealFeedback}
          rename={(author) => {
            if (author !== latest.current.reviewer.author)
              apply({ ...latest.current, reviewer: { ...latest.current.reviewer, author } })
          }}
          decide={(entry, accept) =>
            update(
              decideRevision(latest.current, entry.id, accept),
              accept ? 'accepted change' : 'rejected change'
            )
          }
        />
      )}
      {proposal && (
        <Dialog title="Apply to other identical segments?" onClose={() => propagate(false)}>
          <div className="segment-propagate">
            <div className="segment-edit-preview">
              <p lang="zh-CN">{proposal.source}</p>
              <p>
                “{proposal.before}” → <strong>“{proposal.after}”</strong>
              </p>
            </div>
            <p>
              Found {proposal.matches.length} other identical{' '}
              {proposal.matches.length === 1 ? 'segment' : 'segments'} across{' '}
              {new Set(proposal.matches.map((s) => s.sectionId)).size}{' '}
              {new Set(proposal.matches.map((s) => s.sectionId)).size === 1
                ? 'section'
                : 'sections'}
              .
            </p>
            <label>
              <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} />
              Don’t ask again for this file
            </label>
          </div>
          <div className="dialog-actions">
            <button className="button" onClick={() => propagate(false)}>
              No, only this segment
            </button>
            <button className="button primary" onClick={() => propagate(true)}>
              Yes, apply to all ({proposal.matches.length})
            </button>
          </div>
        </Dialog>
      )}
      {inspect && (
        <div className="doc-drawer">
          <Dialog title="Inspect Markdown" wide onClose={() => setInspect(false)}>
            <div className="doc-markdown-info">
              <label>
                <input
                  type="checkbox"
                  checked={includeComments}
                  onChange={(e) => setIncludeComments(e.target.checked)}
                />
                Include source comments
              </label>
              <button className="button compact" onClick={() => void copy()}>
                <Icon name="copy" size={13} />
                Copy Clean Markdown
              </button>
            </div>
            <pre tabIndex={0}>{toMarkdown(state, { includeComments })}</pre>
          </Dialog>
        </div>
      )}
    </main>
  )
}
