import type { Chart, WorkbookState } from './model'
import { chartText, chartValueLocked } from './services'
import { chartReviewId } from './review'

const escapeXml = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c]!
  )
/** All SVG text is escaped, including post-edits from the workspace. */
export function chartSvg(st: WorkbookState, ch: Chart, original: boolean, interactive = false) {
  const text = (k: string) => chartText(st, ch, k, original)
  const nodes: string[] = []
  function label(
    x: number,
    y: number,
    value: string,
    field = '',
    size = 12,
    anchor = 'start',
    color = '#33465b',
    bold = false
  ) {
    const edit = interactive && field && !chartValueLocked(st, ch, field)
    const attrs = edit
      ? ' data-review-id="' +
        escapeXml(chartReviewId(ch, field)) +
        '" data-field="' +
        field +
        '" tabindex="0" role="button" aria-label="Edit ' +
        escapeXml(field) +
        ': ' +
        escapeXml(value) +
        '"'
      : ''
    nodes.push(
      '<text x="' +
        x +
        '" y="' +
        y +
        '" fill="' +
        color +
        '" text-anchor="' +
        anchor +
        '" font-size="' +
        size +
        '" font-weight="' +
        (bold ? 600 : 400) +
        '"' +
        attrs +
        '>' +
        escapeXml(value) +
        '</text>'
    )
  }
  nodes.push('<rect width="600" height="242" fill="#ffffff"/>')
  label(20, 26, text('title'), 'title', 17, 'start', '#142c42', true)
  label(20, 48, text('yAxis'), 'yAxis', 11)
  label(562, 48, text('series'), 'series', 11, 'end', '#157c80')
  if (ch.second)
    label(
      562,
      65,
      ch.second.series[original ? 0 : 1] + ' · ' + ch.second.axis[original ? 0 : 1],
      '',
      10,
      'end',
      '#a35c31'
    )
  const numbers = ch.values.map((n, i) => {
    if (original) return n
    const label = text('value' + i).replace(/[$,]/g, '')
    const value = Number(label)
    return Number.isFinite(value) ? value : n
  })
  const max = Math.max(1, ...numbers) * 1.08
  for (let i = 0; i <= 3; i++) {
    const y = 185 - i * 36
    nodes.push(
      '<line x1="48" x2="558" y1="' + y + '" y2="' + y + '" stroke="#dce4e8" stroke-width="1"/>'
    )
  }
  numbers.forEach((v, i) => {
    const x = 99 + i * 119
    const h = Math.max(1, (Math.max(0, v) / max) * 112)
    nodes.push(
      '<rect x="' +
        x +
        '" y="' +
        (185 - h) +
        '" width="48" height="' +
        h +
        '" rx="3" fill="' +
        (i === numbers.length - 1 ? '#248a89' : '#75afac') +
        '"/>'
    )
    label(x + 24, 179 - h, text('value' + i), 'value' + i, 11, 'middle')
    label(x + 24, 204, text('category' + i), 'category' + i, 11, 'middle')
  })
  if (ch.second) {
    const max2 = Math.max(...ch.second.values) * 1.2
    const points = ch.second.values.map((v, i) => [123 + i * 119, 185 - (v / max2) * 100])
    nodes.push(
      '<polyline points="' +
        points.map((p) => p.join(',')).join(' ') +
        '" fill="none" stroke="#bf774c" stroke-width="3"/>'
    )
    points.forEach(([x, y], i) => {
      nodes.push('<circle cx="' + x + '" cy="' + y + '" r="4" fill="#bf774c"/>')
      label(x + 14, y + 14, String(ch.second!.values[i]), '', 10, 'start', '#945430')
    })
  }
  label(300, 230, text('xAxis'), 'xAxis', 12, 'middle')
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 242" width="600" height="242" role="group" aria-label="' +
    escapeXml(text('title')) +
    '" font-family="Arial, sans-serif">' +
    nodes.join('') +
    '</svg>'
  )
}
export async function chartPng(st: WorkbookState, ch: Chart, original: boolean) {
  const url = URL.createObjectURL(
    new Blob([chartSvg(st, ch, original)], { type: 'image/svg+xml;charset=utf-8' })
  )
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Could not render the chart for export.'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = 1200
    canvas.height = 484
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Chart rendering requires a canvas context.')
    ctx.drawImage(img, 0, 0, 1200, 484)
    return canvas.toDataURL('image/png')
  } finally {
    URL.revokeObjectURL(url)
  }
}
