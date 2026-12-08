import type { ImageRange } from 'exceljs'
import { chartReviewId, noteReviewId } from './review'
import { addFeedbackNote, withNoteAuthors, workbookFeedback } from './reviewExport'
import type { GridCell, WorkbookState } from './model'
import {
  chartText,
  hasVision,
  includedSheets,
  numericValue,
  position,
  targetText,
  toUSD,
  visibleCells,
} from './services'
import { chartPng } from './charts'

const line = (s: string) => s.replace(/[\r\n]+/g, ' ').trim()
const tableValue = (s: string) => line(s).replace(/\\/g, '\\\\').replace(/\|/g, '\\|')
function table(rows: string[][]) {
  if (!rows.length) return ''
  const fmt = (r: string[]) => '| ' + r.map(tableValue).join(' | ') + ' |'
  return [fmt(rows[0]), fmt(rows[0].map(() => '---')), ...rows.slice(1).map(fmt)].join('\n')
}
export function toMarkdown(st: WorkbookState) {
  const sections: string[] = []
  for (const s of includedSheets(st)) {
    const cells = visibleCells(s, st.options.includeHiddenRows)
    const val = (c: GridCell) => targetText(st, c)
    const byRow = (row: number) => cells.filter((c) => c.row === row)
    const lines = ['## ' + line(s.nameEn)]
    if (s.sections) {
      for (const c of cells.filter((c) => c.role === 'title')) lines.push(line(val(c)))
      for (const section of s.sections) {
        const heading = cells.find((c) => c.id === section.headingId)
        if (!heading) continue
        if (section.mode === 'table') {
          const parent = cells.find(
            (c) =>
              c.role === 'section' && c.row === heading.row - 1 && c.colSpan === s.colWidths.length
          )
          if (parent && section.start === 0) lines.push('### ' + line(val(parent)))
        }
        lines.push('### ' + line(val(heading)))
        const rows = section.rows.map((r) =>
          byRow(r).filter((c) => c.col >= section.start && c.col <= section.end)
        )
        if (section.mode === 'table') lines.push(table(rows.map((r) => r.map(val))))
        else {
          const items: string[] = []
          for (const row of rows)
            for (let i = 0; i < row.length; i += 2) {
              const key = line(val(row[i]))
              const value = line(row[i + 1] ? val(row[i + 1]) : '')
              items.push(row[i].id === heading.id ? value : '- **' + key + '** · ' + value)
            }
          lines.push(items.join('\n'))
        }
      }
    } else {
      const rows = [...new Set(cells.map((c) => c.row))]
      const cols = s.colWidths
        .map((_, i) => i)
        .filter((i) => st.options.includeHiddenRows || !s.hiddenCols.includes(i))
      lines.push(
        table(
          rows.map((r) =>
            cols.map((col) => {
              const c = byRow(r).find((c) => c.col === col)
              return c ? val(c) : ''
            })
          )
        )
      )
    }
    for (const ch of s.charts) {
      const orig = !hasVision(st, s)
      const t = (f: string) => chartText(st, ch, f, orig)
      if (ch.strategy === 'text_summary' && !orig) {
        lines.push(
          '> [!summary] ' +
            line(t('title')) +
            '\n' +
            ch.summary!.map((_, i) => '> - ' + line(t('summary' + i))).join('\n')
        )
      } else {
        const head = [t('xAxis'), t('series') + ' (' + t('yAxis') + ')']
        if (ch.second)
          head.push(ch.second.series[orig ? 0 : 1] + ' (' + ch.second.axis[orig ? 0 : 1] + ')')
        lines.push(
          '### ' + line(t('title')),
          table([
            head,
            ...ch.categories.map((_, i) => [
              t('category' + i),
              t('value' + i),
              ...(ch.second ? [String(ch.second.values[i])] : []),
            ]),
          ])
        )
      }
    }
    for (const c of cells.filter((c) => c.role === 'footnote' || c.role === 'stamp'))
      if (val(c))
        lines.push(
          '> [!note] ' + (c.role === 'footnote' ? 'Footnote' : 'Stamp') + ' · ' + line(val(c))
        )
    for (const note of s.comments.filter((n) => cells.some((c) => c.id === n.cellId)))
      lines.push(
        '> [!note] Cell ' + note.coord + ': ' + line(st.commentEdits[note.cellId] ?? note.enText)
      )
    sections.push(lines.filter(Boolean).join('\n\n'))
  }
  return sections.join('\n\n') + '\n'
}
const colors: Record<string, string> = {
  title: 'FF21566D',
  section: 'FFD3E7EB',
  header: 'FFE4EDF3',
  green: 'FFDDEEE4',
  amber: 'FFFBEAC5',
  red: 'FFF5DAD7',
  total: 'FFD8ECE9',
  footnote: 'FFF3F6F7',
  stamp: 'FFF9EEEE',
  data: 'FFFFFFFF',
}
function sheetName(name: string, used: Set<string>) {
  const clean =
    name
      .replace(/[\\/*?:\[\]]/g, ' ')
      .replace(/^'+|'+$/g, '')
      .trim() || 'Sheet'
  let candidate = clean.slice(0, 31),
    i = 1
  while (used.has(candidate.toLowerCase())) {
    const suffix = ' (' + ++i + ')'
    candidate = clean.slice(0, 31 - suffix.length) + suffix
  }
  used.add(candidate.toLowerCase())
  return candidate
}
function wrappedLines(text: string, charsPerLine: number) {
  return text
    .split(/\r?\n/)
    .reduce((n, line) => n + Math.max(1, Math.ceil(line.length / Math.max(1, charsPerLine))), 0)
}
export async function toXlsx(st: WorkbookState): Promise<Blob> {
  const { default: ExcelJS } = await import('exceljs')
  const out = new ExcelJS.Workbook()
  out.creator = 'Workbench Sheets'
  const used = new Set<string>()
  const sheets = includedSheets(st)
  const feedback = workbookFeedback(st)
  const noteAuthors = new Map<number, Map<string, string>>()
  for (const s of sheets) {
    const authors = new Map<string, string>()
    const ws = out.addWorksheet(sheetName(s.nameEn, used), {
      views: [{ state: 'frozen', xSplit: s.freezeCols, ySplit: s.freezeRows }],
    })
    if (s.hidden && sheets.some((other) => !other.hidden)) ws.state = 'hidden'
    const cols = s.colWidths
      .map((_, i) => i)
      .filter((i) => st.options.includeHiddenRows || !s.hiddenCols.includes(i))
    cols.forEach((col, i) => {
      const dest = ws.getColumn(i + 1)
      dest.width = Math.max(13, Math.round(s.colWidths[col] / 7))
      dest.hidden = s.hiddenCols.includes(col)
    })
    const cells = visibleCells(s, st.options.includeHiddenRows)
    const maxRow = Math.max(...cells.map((c) => c.row + (c.rowSpan ?? 1) - 1))
    const rows = Array.from({ length: maxRow + 1 }, (_, i) => i).filter(
      (i) => st.options.includeHiddenRows || !s.hiddenRows.includes(i)
    )
    const plain = s.kind === 'form' && !hasVision(st, s)
    for (const c of cells) {
      const r = rows.indexOf(c.row) + 1
      const p = position(c, plain)
      const col = cols.indexOf(p.col) + 1
      if (!r || !col) continue
      const spanCols = cols.filter((i) => i >= p.col && i < p.col + p.span).length
      const spanRows = rows.filter((i) => i >= c.row && i < c.row + (c.rowSpan ?? 1)).length
      if (spanCols > 1 || spanRows > 1) ws.mergeCells(r, col, r + spanRows - 1, col + spanCols - 1)
      const cell = ws.getCell(r, col)
      const text = targetText(st, c)
      cell.value = text
      if (c.scale) {
        const num = st.options.convertRmbToUsd ? toUSD(c.numeric!, c.scale) : numericValue(st, c)
        if (num !== undefined) {
          cell.value = num
          cell.numFmt = st.options.convertRmbToUsd
            ? '"$"#,##0.00'
            : c.scale === 'yuan'
              ? '#,##0.00'
              : '#,##0.0'
        }
      } else if (c.invariant && /^\d+(\.\d+)?$/.test(text) && !/^0\d/.test(text))
        cell.value = Number(text)
      cell.font = {
        name: 'Calibri',
        size: c.role === 'title' ? 15 : 11,
        bold: ['title', 'section', 'header', 'total'].includes(c.role ?? ''),
        color: { argb: c.role === 'title' ? 'FFFFFFFF' : 'FF203544' },
      }
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: colors[c.fill ?? c.role ?? 'data'] },
      }
      cell.alignment = {
        vertical: 'middle',
        wrapText: true,
        horizontal: c.numeric !== undefined ? 'right' : 'left',
      }
      const edge = { style: 'thin' as const, color: { argb: 'FFCFDCE1' } }
      cell.border = { top: edge, bottom: edge, left: edge, right: edge }
      const width = s.colWidths.slice(p.col, p.col + p.span).reduce((a, b) => a + b, 0)
      const row = ws.getRow(r)
      row.height = Math.max(
        row.height ?? 24,
        Math.ceil((wrappedLines(text, (width - 18) / 7.8) * 17) / spanRows) + 9
      )
      row.hidden = s.hiddenRows.includes(c.row)
      const note = s.comments.find((n) => n.cellId === c.id)
      if (note) cell.note = st.commentEdits[c.id] ?? note.enText
      addFeedbackNote(
        cell,
        [...(feedback.get(c.id) ?? []), ...(feedback.get(noteReviewId(c.id)) ?? [])],
        authors
      )
    }
    let chartRow = rows.length + 2
    for (const ch of s.charts) {
      const original = !hasVision(st, s)
      if (ch.strategy === 'text_summary' && !original) {
        const texts = [
          chartText(st, ch, 'title'),
          ...ch.summary!.map((_, i) => chartText(st, ch, 'summary' + i)),
        ]
        texts.forEach((value, i) => {
          ws.mergeCells(chartRow, 1, chartRow, Math.max(2, cols.length))
          const c = ws.getCell(chartRow, 1)
          c.value = value
          addFeedbackNote(
            c,
            feedback.get(chartReviewId(ch, i === 0 ? 'title' : 'summary' + (i - 1))) ?? [],
            authors
          )
          c.font = {
            name: 'Calibri',
            bold: i === 0,
            size: i === 0 ? 14 : 11,
            color: { argb: 'FF174C53' },
          }
          c.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: i === 0 ? 'FFCCE7E5' : 'FFEEF7F6' },
          }
          c.alignment = { wrapText: true, vertical: 'middle' }
          ws.getRow(chartRow++).height = Math.max(28, wrappedLines(value, cols.length * 14) * 19)
        })
      } else {
        const entries = [...feedback]
          .filter(([id]) => id.startsWith('chart:' + ch.id + ':'))
          .flatMap(([, entries]) => entries)
        if (entries.length) {
          const caption = ws.getCell(chartRow - 1, 1)
          caption.value = chartText(st, ch, 'title') + ' · Translation review'
          ws.mergeCells(chartRow - 1, 1, chartRow - 1, cols.length)
          caption.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FF285E7C' } }
          caption.alignment = { wrapText: true, vertical: 'middle' }
          ws.getRow(chartRow - 1).height = Math.max(
            24,
            wrappedLines(caption.value, cols.length * 14) * 17
          )
          addFeedbackNote(caption, entries, authors)
        }
        const png = await chartPng(st, ch, original)
        const id = out.addImage({ base64: png, extension: 'png' })
        // ExcelJS's one-cell writer adds an invalid editAs attribute to oneCellAnchor.
        // A two-cell anchor retains the same physical dimensions and opens in strict readers.
        let remaining = 600,
          endCol = 0
        while (remaining > 0) {
          const column = ws.getColumn(endCol + 1)
          const width = column.hidden ? 0 : Math.floor((column.width ?? 9) * 7 + 5)
          if (width > remaining) {
            endCol += remaining / width
            break
          }
          remaining -= width
          endCol++
        }
        const chartTop = chartRow - 1
        let remainingHeight = 242,
          endRow = chartTop
        while (remainingHeight > 0) {
          const row = ws.getRow(endRow + 1)
          const height = row.hidden ? 0 : ((row.height ?? 15) * 4) / 3
          if (height > remainingHeight) {
            endRow += remainingHeight / height
            break
          }
          remainingHeight -= height
          endRow++
        }
        // The documented coordinate objects are normalized to Anchor instances by ExcelJS.
        const range = {
          tl: { col: 0, row: chartTop },
          br: { col: endCol, row: endRow },
        } as ImageRange
        ws.addImage(id, { ...range, editAs: 'oneCell' })
        chartRow += 15
      }
    }
    if (authors.size) noteAuthors.set(ws.id, authors)
  }
  return withNoteAuthors(await out.xlsx.writeBuffer(), noteAuthors)
}
export const workbookExportService = { toMarkdown, toXlsx }
