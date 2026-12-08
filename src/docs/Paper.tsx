import { Fragment, type ReactNode } from 'react'
import type { DocBlock, DocumentData } from './model'
import { docVisualSvg } from './visuals'

export function Visual({ asset, seal = false }: { asset: string; seal?: boolean }) {
  return (
    <img
      className={'doc-visual' + (seal ? ' seal' : '')}
      alt={seal ? 'Official red seal' : 'Source diagram'}
      src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(docVisualSvg(asset))}
    />
  )
}

export function PageFlow<T extends DocBlock>({
  blocks,
  render,
  columns = false,
}: {
  blocks: T[]
  render: (b: T) => ReactNode
  columns?: boolean
}) {
  if (!columns || !blocks.some((b) => b.sourceColumn))
    return (
      <>
        {blocks.map((b) => (
          <Fragment key={b.id}>{render(b)}</Fragment>
        ))}
      </>
    )
  const first = blocks.findIndex((b) => b.sourceColumn)
  const before = blocks.slice(0, first),
    rest = blocks.slice(first)
  return (
    <>
      {before.map((b) => (
        <Fragment key={b.id}>{render(b)}</Fragment>
      ))}
      <div className="doc-columns">
        {[1, 2].map((n) => (
          <div key={n}>
            {rest
              .filter((b) => b.sourceColumn === n)
              .map((b) => (
                <Fragment key={b.id}>{render(b)}</Fragment>
              ))}
          </div>
        ))}
      </div>
      {rest
        .filter((b) => !b.sourceColumn)
        .map((b) => (
          <Fragment key={b.id}>{render(b)}</Fragment>
        ))}
    </>
  )
}

export function blockClass(b: DocBlock, type = b.type) {
  return (
    'doc-block doc-' +
    type +
    (b.isRunningHeaderFooter ? ' doc-running' : '') +
    (b.id.endsWith('_masthead') ? ' doc-masthead' : '') +
    (b.id.endsWith('_reference') ? ' doc-reference' : '')
  )
}
export function ListBullet({ b }: { b: DocBlock }) {
  return (
    <span className="doc-marker" aria-hidden="true">
      {b.listStyle === 'number' ? String(b.listNumber ?? 1) + '.' : b.listLevel ? '◦' : '•'}
    </span>
  )
}
export function SourcePaper({
  doc,
  page,
  mini = false,
}: {
  doc: DocumentData
  page: number
  mini?: boolean
}) {
  const blocks = doc.blocks.filter((b) => b.pageNumber === page)
  return (
    <div className={'doc-preview-frame' + (mini ? ' mini' : '')}>
      <div className={'doc-paper doc-preview-paper doc-paper-' + doc.format} lang="zh-CN">
        <PageFlow
          columns
          blocks={blocks}
          render={(b) => (
            <div
              className={blockClass(b)}
              style={{ marginInlineStart: b.listLevel ? b.listLevel + 'em' : undefined }}
            >
              {b.type === 'list_item' && <ListBullet b={b} />}
              {b.type === 'footnote' && <sup>{b.footnoteIndex}</sup>}
              {b.visualMeta && (
                <Visual asset={b.visualMeta.assetSvgKey} seal={b.type === 'official_seal'} />
              )}
              {b.sourceSentences.map((s) => (
                <Fragment key={s.id}>
                  {s.zhText}
                  {s.footnoteRefs?.map((n) => (
                    <sup key={n}>{n}</sup>
                  ))}
                </Fragment>
              ))}
              {b.tableRows && (
                <table>
                  <tbody>
                    {b.tableRows.map((r) => (
                      <tr key={r.id}>
                        {r.cells.map((c) =>
                          r.isHeader ? (
                            <th key={c.id}>{c.zhText}</th>
                          ) : (
                            <td key={c.id}>{c.zhText}</td>
                          )
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        />
        <span className="doc-folio">{page}</span>
      </div>
    </div>
  )
}
