import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { visualSvg } from '../assets'
import {
  displayIndex,
  strings,
  type Content,
  type DeckData,
  type DropAlert,
  type SlideData,
  type TargetBlock,
  type WorkingSlide,
} from '../model'
import { renderDiagram } from '../services/diagrams'
import { CoverArt } from './Art'
import { Icon } from './Icon'
import { Dialog } from './Dialog'

export interface FocusLinks {
  active: string[]
  hover: (ids: string[]) => void
  focus: (ids: string[]) => void
}
const noLinks: FocusLinks = { active: [], hover: () => {}, focus: () => {} }
const marked = (ids: string[], links: FocusLinks) =>
  ids.some((id) => links.active.includes(id)) ? ' linked' : ''
const bind = (ids: string[], links: FocusLinks) => ({
  onMouseEnter: () => links.hover(ids),
  onMouseLeave: () => links.hover([]),
  onFocus: () => links.focus(ids),
  onBlur: () => links.focus([]),
})
function SlideMeta({
  deck,
  index,
  source = false,
}: {
  deck: DeckData
  index: number
  source?: boolean
}) {
  return (
    <div className="slide-meta">
      <span>
        <i />
        {source
          ? { strategy: '区域战略', operations: '供应链风控', technology: '智能客服' }[deck.theme]
          : deck.category}
      </span>
      <span>
        {displayIndex(index)} / {displayIndex(deck.slides.length)}
      </span>
    </div>
  )
}
export function SourceSlide({
  slide,
  deck,
  links = noLinks,
  mini = false,
}: {
  slide: SlideData
  deck: DeckData
  links?: FocusLinks
  mini?: boolean
}) {
  const cover = slide.index === 1
  return (
    <div
      lang="zh-CN"
      className={
        'slide-frame source-slide ' +
        deck.theme +
        (cover ? ' slide-cover' : '') +
        (mini ? ' miniature' : '')
      }
      aria-hidden={mini || undefined}
    >
      <SlideMeta deck={deck} index={slide.index} source />
      {cover && (
        <div className="slide-cover-art">
          <CoverArt theme={deck.theme} />
        </div>
      )}
      {slide.vlmRecommended && (
        <svg className="annotation-leader" viewBox="0 0 100 56.25" aria-hidden="true">
          <path
            d="M76 32v5h-5v9h7"
            fill="none"
            stroke="#a87942"
            strokeWidth=".45"
            strokeDasharray="1.2 .65"
          />
          <circle cx="76" cy="32" r=".85" fill="#a87942" />
        </svg>
      )}
      {slide.sourceShapes.map((s) => {
        const ids = [s.id]
        return (
          <div
            key={s.id}
            className={
              'shape shape-' + s.type + (s.header ? ' header-cell' : '') + marked(ids, links)
            }
            data-source-shape-id={s.id}
            style={{
              left: s.box.x + '%',
              top: s.box.y + '%',
              width: s.box.w + '%',
              height: s.box.h + '%',
            }}
            {...bind(ids, links)}
          >
            {s.assetSvgKey ? (
              <div
                className="svg-asset"
                role="img"
                aria-label={s.zhContent}
                dangerouslySetInnerHTML={{ __html: visualSvg(s.assetSvgKey) }}
              />
            ) : (
              <>
                {s.type === 'bullets' && <span aria-hidden="true">{s.level ? '◦' : '•'}</span>}
                {s.zhContent}
              </>
            )}
          </div>
        )
      })}
    </div>
  )
}

export function Editable({
  value,
  onEdit,
  label,
  className = '',
  ids = [],
  links = noLinks,
}: {
  value: string
  onEdit: (value: string) => void
  label: string
  className?: string
  ids?: string[]
  links?: FocusLinks
}) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (ref.current && ref.current.innerText !== value) ref.current.textContent = value
  }, [value])
  return (
    <div
      ref={ref}
      role="textbox"
      aria-label={label}
      aria-multiline="true"
      contentEditable="plaintext-only"
      suppressContentEditableWarning
      spellCheck={false}
      data-mapped-shapes={ids.join(' ')}
      className={'editable ' + className + marked(ids, links)}
      {...bind(ids, links)}
      onInput={(e) => onEdit(e.currentTarget.innerText)}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation()
          e.currentTarget.blur()
        }
      }}
    />
  )
}
export function DiagramPreview({ code }: { code: string }) {
  const [render, setRender] = useState({ svg: '', error: '' })
  useEffect(() => {
    let current = true
    const timer = window.setTimeout(() => {
      renderDiagram(code)
        .then((svg) => {
          if (current) setRender({ svg, error: '' })
        })
        .catch(() => {
          if (current) setRender({ svg: '', error: 'Diagram syntax needs attention.' })
        })
    }, 70)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [code])
  return render.svg ? (
    <div className="diagram-svg" dangerouslySetInnerHTML={{ __html: render.svg }} />
  ) : (
    <span className="diagram-status">{render.error || 'Rendering diagram…'}</span>
  )
}
export function DiagramEditor({
  block,
  onSave,
  onClose,
}: {
  block: TargetBlock
  onSave: (s: string) => void
  onClose: () => void
}) {
  const [code, setCode] = useState(block.mermaidCode ?? ''),
    [svg, setSvg] = useState(''),
    [valid, setValid] = useState(false),
    [error, setError] = useState('')
  useEffect(() => {
    let current = true
    const t = window.setTimeout(
      () =>
        renderDiagram(code)
          .then((v) => {
            if (current) {
              setSvg(v)
              setError('')
              setValid(true)
            }
          })
          .catch((e) => {
            if (current) {
              setError(
                'Check the Mermaid syntax. ' + (e instanceof Error ? e.message.split('\n')[0] : '')
              )
              setValid(false)
            }
          }),
      160
    )
    return () => {
      clearTimeout(t)
      current = false
    }
  }, [code])
  return (
    <Dialog title="Edit Mermaid diagram" onClose={onClose} wide>
      <div className="diagram-editor">
        <label>
          Mermaid source
          <textarea
            spellCheck={false}
            autoFocus
            value={code}
            onChange={(e) => {
              setValid(false)
              setCode(e.target.value)
            }}
          />
        </label>
        <div>
          <span className="field-label">Live preview</span>
          <div className="diagram-preview" dangerouslySetInnerHTML={{ __html: svg }} />
        </div>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button" onClick={onClose}>
          Cancel
        </button>
        <button className="button primary" disabled={!valid} onClick={() => onSave(code)}>
          Apply changes <Icon name="check" size={15} />
        </button>
      </div>
    </Dialog>
  )
}
function Ghost({
  alert,
  resolve,
  links,
}: {
  alert: DropAlert
  resolve: (id: string, a: 'inserted' | 'dismissed') => void
  links: FocusLinks
}) {
  const [expanded, setExpanded] = useState(true)
  const ids = [alert.sourceShapeId]
  return (
    <aside
      className={'ghost' + marked(ids, links)}
      data-mapped-shapes={ids.join(' ')}
      {...bind(ids, links)}
    >
      <button
        className="ghost-heading"
        aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}
      >
        <Icon name="warn" size={13} />
        {alert.label}
        <span className="grow" />
        <Icon name={expanded ? 'down' : 'right'} size={12} />
      </button>
      {expanded && (
        <>
          <p lang="zh-CN">{alert.zhSnippet}</p>
          <div className="ghost-actions">
            <button onClick={() => resolve(alert.id, 'inserted')}>Insert &amp; Translate</button>
            <button onClick={() => resolve(alert.id, 'dismissed')}>Dismiss as Decorative</button>
          </div>
        </>
      )}
    </aside>
  )
}
type BlockViewProps = {
  block: TargetBlock
  links: FocusLinks
  update: (id: string, patch: Partial<TargetBlock>) => void
  editDiagram: (id: string) => void
}
function BlockView({ block: b, links, update, editDiagram }: BlockViewProps) {
  const [peek, setPeek] = useState(false)
  const ids = b.sourceShapeIds
  const edit = (content: Content) => update(b.id, { enContent: content })
  const editable = (
    str: string,
    onEdit: (v: string) => void,
    label: string,
    idList = ids,
    className = ''
  ) => (
    <Editable
      value={str}
      onEdit={onEdit}
      label={label}
      ids={idList}
      links={links}
      className={className}
    />
  )
  const caption = () =>
    editable(b.caption ?? '', (v) => update(b.id, { caption: v }), 'Visual caption', ids, 'caption')
  let body: ReactNode
  if (b.type === 'table') {
    const rows = b.enContent as string[][]
    let offset = 0
    body = (
      <table>
        <thead>
          <tr>
            {rows[0].map((v, c) => (
              <th key={c}>
                {editable(
                  v,
                  (n) =>
                    edit(
                      rows.map((row, i) => (i === 0 ? row.map((s, j) => (j === c ? n : s)) : row))
                    ),
                  'Header cell ' + (c + 1),
                  [ids[offset++]]
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.slice(1).map((row, r) => (
            <tr key={r}>
              {row.map((v, c) => (
                <td key={c}>
                  {editable(
                    v,
                    (n) =>
                      edit(
                        rows.map((rr, i) =>
                          i === r + 1 ? rr.map((s, j) => (j === c ? n : s)) : rr
                        )
                      ),
                    'Row ' + (r + 2) + ', cell ' + (c + 1),
                    [ids[offset++]]
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    )
  } else if (b.type === 'bullets') {
    const items = b.enContent as string[]
    body = (
      <ul>
        {items.map((v, i) => (
          <li
            key={i}
            style={{
              marginLeft: (b.levels?.[i] ?? 0) * 1.7 + 'em',
              listStyle: b.levels?.[i] ? 'circle' : 'disc',
            }}
          >
            {editable(v, (n) => edit(items.map((s, j) => (i === j ? n : s))), 'Bullet ' + (i + 1), [
              ids[i] ?? ids[0],
            ])}
          </li>
        ))}
      </ul>
    )
  } else if (['mermaid', 'visual', 'visual_summary'].includes(b.type)) {
    const isSummary = b.type === 'visual_summary'
    body = (
      <>
        {b.type !== 'visual' && (
          <div className="visual-tools">
            <span>
              <Icon name={isSummary ? 'layers' : 'code'} size={12} />
              {isSummary ? 'Structured summary' : 'Mermaid reconstruction'}
            </span>
            <button onClick={() => setPeek(!peek)} aria-pressed={peek}>
              <Icon name="eye" size={12} />
              {peek ? 'Hide original' : 'Peek at original'}
            </button>
          </div>
        )}
        {(peek || b.type === 'visual') && (
          <div
            role="img"
            aria-label="Original Chinese visual"
            className={'original-graphic' + marked(ids, links)}
            data-mapped-shapes={ids.join(' ')}
            {...bind(ids, links)}
            dangerouslySetInnerHTML={{ __html: visualSvg(b.assetSvgKey!) }}
          />
        )}
        {!peek && b.type === 'mermaid' && (
          <button
            className={'diagram-button' + marked(ids, links)}
            data-mapped-shapes={ids.join(' ')}
            {...bind(ids, links)}
            aria-label="Edit Mermaid diagram"
            onClick={() => editDiagram(b.id)}
          >
            <DiagramPreview code={b.mermaidCode!} />
            <span className="diagram-edit">
              <Icon name="edit" size={12} /> Edit diagram
            </span>
          </button>
        )}
        {isSummary && !peek ? (
          <div className="summary-callout">
            {caption()}
            <ul>
              {strings(b.enContent).map((v, i) => (
                <li key={i}>
                  {editable(
                    v,
                    (n) => edit(strings(b.enContent).map((s, j) => (i === j ? n : s))),
                    'Summary item ' + (i + 1)
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : (
          caption()
        )}
      </>
    )
  } else
    body = editable(
      String(b.enContent),
      edit,
      { heading: 'Slide title', subheading: 'Slide subtitle', callout: 'Callout' }[
        b.type as 'heading' | 'subheading' | 'callout'
      ]
    )
  return (
    <div
      data-target-block-id={b.id}
      className={'target-block tb-' + b.type + (b.isEdited ? ' was-edited' : '')}
    >
      {body}
    </div>
  )
}
export function TargetSlide({
  slide,
  deck,
  links,
  update,
  resolve,
  editDiagram,
}: {
  slide: WorkingSlide
  deck: DeckData
  links: FocusLinks
  update: BlockViewProps['update']
  resolve: (id: string, action: 'inserted' | 'dismissed') => void
  editDiagram: BlockViewProps['editDiagram']
}) {
  const cover = slide.index === 1
  const groups: { label?: string; blocks: TargetBlock[] }[] = []
  slide.targetBlocks.forEach((b) => {
    const last = groups.at(-1)
    if (b.group && last?.label === b.group) last.blocks.push(b)
    else groups.push({ label: b.group, blocks: [b] })
  })
  return (
    <div
      className={'slide-frame target-slide ' + deck.theme + (cover ? ' slide-cover' : '')}
      lang="en"
    >
      <SlideMeta deck={deck} index={slide.index} />
      {cover && (
        <div className="slide-cover-art">
          <CoverArt theme={deck.theme} />
        </div>
      )}
      <div
        className={
          'target-scroll' +
          (slide.targetBlocks.reduce((n, b) => n + strings(b.enContent).join('').length, 0) > 360
            ? ' compact-text'
            : '')
        }
      >
        {groups.map((g) => (
          <div
            key={g.blocks[0].id}
            className={g.label ? 'semantic-group' : 'block-wrap'}
            data-group={g.label}
          >
            {g.blocks.map((b) => (
              <BlockView
                key={b.id}
                block={b}
                update={update}
                links={links}
                editDiagram={editDiagram}
              />
            ))}
          </div>
        ))}
        {slide.dropAlerts
          .filter((a) => a.status === 'unresolved')
          .map((a) => (
            <Ghost key={a.id} alert={a} resolve={resolve} links={links} />
          ))}
      </div>
    </div>
  )
}
