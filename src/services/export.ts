import type { DeckState, TargetBlock } from '../model'
import { strings } from '../model'
import { visualSvg } from '../assets'
import { renderDiagram } from './diagrams'

const cell = (s: string) => s.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
const noteQuote = (s: string) =>
  s
    .split('\n')
    .map((l) => '> ' + l)
    .join('\n')
function blockMarkdown(b: TargetBlock): string {
  const lines = strings(b.enContent)
  switch (b.type) {
    case 'heading':
      return '# ' + lines.join(' ')
    case 'subheading':
      return '## ' + lines.join(' ')
    case 'bullets':
      return lines
        .map((t, i) => '  '.repeat(b.levels?.[i] ?? 0) + '- ' + t.replace(/\n/g, '\n  '))
        .join('\n')
    case 'table': {
      const rows = b.enContent as string[][]
      return [rows[0], rows[0].map(() => '---'), ...rows.slice(1)]
        .map((row) => '| ' + row.map(cell).join(' | ') + ' |')
        .join('\n')
    }
    case 'callout':
      return '> [!note]\n' + noteQuote(lines.join('\n'))
    case 'visual_summary':
      return (
        '> [!note] ' +
        (b.caption ?? 'Visual summary') +
        '\n' +
        lines.map((t) => noteQuote('- ' + t)).join('\n')
      )
    case 'mermaid': {
      const code = b.mermaidCode ?? ''
      const longest = Math.max(2, ...[...code.matchAll(/`+/g)].map((m) => m[0].length))
      const fence = '`'.repeat(longest + 1)
      return fence + 'mermaid\n' + code + '\n' + fence + (b.caption ? '\n\n' + b.caption : '')
    }
    case 'visual':
      return b.caption ?? ''
  }
}
export function toMarkdown(deck: DeckState) {
  return (
    deck.slides
      .map((s) =>
        [
          ...s.targetBlocks.map(blockMarkdown),
          ...(s.speakerNotes.en ? ['Note: ' + s.speakerNotes.en] : []),
        ]
          .filter(Boolean)
          .join('\n\n')
      )
      .join('\n\n---\n\n') + '\n'
  )
}
async function rasterize(svg: string) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const root = doc.documentElement
  const vb = (root.getAttribute('viewBox') ?? '0 0 780 255').split(/[ ,]+/).map(Number)
  const ratio = vb[2] / vb[3] || 3
  const width = Math.max(1, Math.round(Math.min(1600, 900 * ratio))),
    height = Math.max(1, Math.round(width / ratio))
  root.setAttribute('width', String(width))
  root.setAttribute('height', String(height))
  root.style.removeProperty('max-width')
  const blob = new Blob([new XMLSerializer().serializeToString(root)], {
    type: 'image/svg+xml;charset=utf-8',
  })
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve()
      img.onerror = () => reject(new Error('Could not rasterize the slide visual.'))
      img.src = url
    })
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas is unavailable in this browser.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    return { data: canvas.toDataURL('image/png'), ratio }
  } finally {
    URL.revokeObjectURL(url)
  }
}

function weight(b: TargetBlock) {
  if (b.type === 'table') return (b.enContent as string[][]).length * 0.78
  if (b.type === 'visual' || b.type === 'mermaid') return 3.6
  if (b.type === 'visual_summary' || b.type === 'bullets')
    return strings(b.enContent).reduce((n, t) => n + 0.45 + Math.ceil(t.length / 86) * 0.2, 0)
  return b.type === 'heading'
    ? 1.1
    : 0.5 + Math.ceil(strings(b.enContent).join('').length / 90) * 0.28
}
export async function toPptx(deck: DeckState) {
  const { default: PowerPoint } = await import('pptxgenjs')
  const pptx = new PowerPoint()
  pptx.layout = 'LAYOUT_WIDE'
  pptx.author = 'Folio Translation Studio'
  pptx.title = deck.titleEn
  const color = { strategy: '2B5542', operations: '895639', technology: '645B87' }[deck.theme]
  const tint = { strategy: 'E8EFE4', operations: 'F6EBDD', technology: 'EEEAF5' }[deck.theme]
  pptx.theme = { headFontFace: 'Georgia', bodyFontFace: 'Aptos' }
  for (const state of deck.slides) {
    const slide = pptx.addSlide()
    slide.background = { color: state.index === 1 ? tint : 'FAFAF6' }
    const x = 0.62,
      w = 12.08
    slide.addText(deck.category.toUpperCase(), {
      x,
      y: 0.22,
      w: 6,
      h: 0.25,
      fontFace: 'Aptos',
      fontSize: 11,
      bold: true,
      color,
      margin: 0,
    })
    slide.addText(
      String(state.index).padStart(2, '0') + ' / ' + String(deck.slides.length).padStart(2, '0'),
      { x: 10.4, y: 0.22, w: 2.25, h: 0.25, fontSize: 11, color, align: 'right', margin: 0 }
    )
    if (state.index === 1) {
      state.targetBlocks.forEach((b, i) =>
        slide.addText(strings(b.enContent).join(' '), {
          x: 0.84,
          y: i ? 4.24 : 1.72,
          w: 11.25,
          h: i ? 1.2 : 2.22,
          fontFace: i ? 'Aptos' : 'Georgia',
          fontSize: i ? 23 : 46,
          color,
          bold: !i,
          margin: 0,
          fit: 'shrink',
          valign: 'middle',
        })
      )
    } else {
      const blocks = state.targetBlocks
      const total = blocks.reduce((a, b) => a + weight(b), 0)
      const gap = 0.09
      const scale = Math.min(1.4, (6.5 - gap * (blocks.length - 1)) / total)
      let y = 0.66
      for (const b of blocks) {
        const h = weight(b) * scale,
          lines = strings(b.enContent)
        const base = {
          x,
          y,
          w,
          h,
          fontFace: 'Aptos',
          fontSize: 19,
          color: '263D31',
          margin: 0.04,
          fit: 'shrink' as const,
          valign: 'middle' as const,
          objectName: b.id,
        }
        if (b.type === 'table') {
          const rows = (b.enContent as string[][]).map((row, i) =>
            row.map((t) => ({
              text: t,
              options: {
                bold: i === 0,
                color: i === 0 ? 'FFFFFF' : '263D31',
                fill: { color: i === 0 ? color : i % 2 ? 'F2F3ED' : 'FFFFFF' },
              },
            }))
          )
          slide.addTable(rows, {
            x,
            y,
            w,
            h,
            rowH: h / rows.length,
            margin: 0.08,
            fontSize: 15,
            fontFace: 'Aptos',
            valign: 'middle',
            autoPage: false,
            border: { type: 'solid', pt: 0.6, color: 'D1D6CD' },
            objectName: b.id,
          })
        } else if (b.type === 'visual' || b.type === 'mermaid') {
          const svg =
            b.type === 'mermaid' ? await renderDiagram(b.mermaidCode!) : visualSvg(b.assetSvgKey!)
          const img = await rasterize(svg)
          const labelH = b.caption ? Math.min(0.65, h * 0.24) : 0
          const ih = Math.min(h - labelH, w / img.ratio),
            iw = ih * img.ratio
          slide.addImage({
            data: img.data,
            x: x + (w - iw) / 2,
            y: y + (h - labelH - ih) / 2,
            w: iw,
            h: ih,
            altText: b.caption ?? '',
            objectName: b.id,
          })
          if (b.caption)
            slide.addText(b.caption, {
              ...base,
              y: y + h - labelH,
              h: labelH,
              fontSize: 15,
              italic: true,
            })
        } else if (b.type === 'bullets' || b.type === 'visual_summary') {
          const labelH = b.type === 'visual_summary' && b.caption ? h * 0.2 : 0
          if (labelH) slide.addText(b.caption!, { ...base, h: labelH, bold: true, color })
          const rh = (h - labelH) / lines.length
          lines.forEach((t, i) => {
            const level = b.levels?.[i] ?? 0
            slide.addText(t, {
              ...base,
              x: x + level * 0.34,
              y: y + labelH + i * rh,
              w: w - level * 0.34,
              h: rh,
              fontSize: 17,
              bullet: { indent: 16 },
              ...(b.type === 'visual_summary' ? { fill: { color: tint }, margin: 0.1 } : {}),
            })
          })
        } else {
          const title = b.type === 'heading',
            callout = b.type === 'callout'
          slide.addText(lines.join('\n'), {
            ...base,
            fontFace: title ? 'Georgia' : 'Aptos',
            fontSize: title ? 32 : callout ? 17 : 20,
            bold: !callout,
            color: title ? color : '283D33',
            ...(callout ? { fill: { color: tint }, margin: 0.12 } : {}),
          })
        }
        y += h + gap
      }
    }
    if (state.speakerNotes.en) slide.addNotes(state.speakerNotes.en)
  }
  await pptx.writeFile({ fileName: deck.titleEn + '.pptx', compression: true })
}
export const exportService = { toMarkdown, toPptx }
export async function copyMarkdown(value: string) {
  try {
    if (!navigator.clipboard?.writeText) throw new Error()
    await navigator.clipboard.writeText(value)
    return
  } catch {
    const field = document.createElement('textarea')
    field.value = value
    field.style.position = 'fixed'
    field.style.opacity = '0'
    const active = document.activeElement as HTMLElement | null
    // A modal dialog makes siblings inert, so keep the fallback in the active dialog.
    ;(document.querySelector('dialog[open]') ?? document.body).appendChild(field)
    field.focus()
    field.select()
    let ok = false
    try {
      ok = document.execCommand('copy')
    } finally {
      field.remove()
      active?.focus()
    }
    if (!ok) throw new Error('Clipboard unavailable. Select and copy the text in Inspect Markdown.')
  }
}
