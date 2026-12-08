import { createFileReview } from '../review/model'
import { workbooks } from './fixtures'
import type {
  Alert,
  Chart,
  GridCell,
  Options,
  SheetData,
  WorkbookData,
  WorkbookState,
} from './model'

export const fxRateService = {
  getRmbToUsdRate: () => ({ rate: 0.15, asOf: '2026-12-08', source: 'demo_static' as const }),
}
export const rateNote =
  'Demo rate as of Dec 8, 2026. 1 RMB (CNY) = $0.1500 USD. Production will use live FX rates.'
export const workbookIngestionService = {
  loadWorkbook(source: string | File): WorkbookData {
    if (typeof source !== 'string') {
      if (!/\.xlsx$/i.test(source.name))
        throw new Error('Choose an Excel workbook with the .xlsx extension.')
      return workbooks[0]
    }
    const book = workbooks.find((b) => b.id === source.trim().toLowerCase())
    if (!book)
      throw new Error(
        'No workbook matches that source ID. Choose a sample ID or open a workbook above.'
      )
    return book
  },
}
export function initialOptions(book: WorkbookData): Options {
  return {
    includedSheetIds: book.sheets.filter((s) => !s.hidden).map((s) => s.id),
    vlmSheetIds: book.sheets.filter((s) => s.charts.length > 0).map((s) => s.id),
    includeHiddenSheets: false,
    includeHiddenRows: false,
    convertRmbToUsd: false,
  }
}
export const workbookTranslationService = {
  translateWorkbook(
    workbookId: string,
    options: Options,
    previous?: WorkbookState
  ): WorkbookState & { readonly qaAlerts: Alert[] } {
    const book = workbookIngestionService.loadWorkbook(workbookId)
    const state: WorkbookState = {
      book,
      edits: {},
      commentEdits: {},
      chartEdits: {},
      dismissed: [],
      review: createFileReview(),
      ...previous,
      options,
    }
    // Expose derived QA at the service boundary without copying it into editable state or drafts.
    return Object.defineProperty(state, 'qaAlerts', {
      get: () => alertsFor(state),
      enumerable: false,
    }) as WorkbookState & { readonly qaAlerts: Alert[] }
  },
}
export const includedSheets = (st: WorkbookState) =>
  st.book.sheets.filter(
    (s) =>
      st.options.includedSheetIds.includes(s.id) && (!s.hidden || st.options.includeHiddenSheets)
  )
export const visibleCells = (s: SheetData, includeHidden: boolean) =>
  s.cells.filter(
    (c) => includeHidden || (!s.hiddenRows.includes(c.row) && !s.hiddenCols.includes(c.col))
  )
export const hasVision = (st: WorkbookState, s: SheetData) => st.options.vlmSheetIds.includes(s.id)
export function position(c: GridCell, plain: boolean) {
  if (!plain || c.plainCol === undefined) return { col: c.col, span: c.colSpan ?? 1 }
  return { col: c.plainCol, span: c.plainCol === 1 || c.plainCol === 4 ? 2 : 1 }
}
export const toUSD = (n: number, scale: 'yuan' | 'wan_yuan') =>
  Math.round(n * (scale === 'wan_yuan' ? 10000 : 1) * fxRateService.getRmbToUsdRate().rate * 100) /
  100
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})
export function numericValue(st: WorkbookState, c: GridCell) {
  const value = st.edits[c.id] ?? c.enText
  return /^-?[\d,]+(?:\.\d+)?$/.test(value) ? Number(value.replaceAll(',', '')) : undefined
}
export function targetText(st: WorkbookState, c: GridCell) {
  if (c.scale && st.options.convertRmbToUsd) {
    // The immutable source amount supplies the conversion. The edit is restored when the toggle is off.
    return usd.format(toUSD(c.numeric!, c.scale))
  }
  const value = st.edits[c.id] ?? c.enText
  if (c.currencyHeader && st.options.convertRmbToUsd)
    return value.replace(/CNY(?: 10,000)?/g, 'USD')
  return value
}
export function chartText(
  st: WorkbookState,
  chart: Chart,
  field: string,
  original = false
): string {
  const t = original ? 0 : 1
  const indexed = field.match(/^(category|value|summary)(\d+)$/)
  const key = chart.id + '.' + field
  const convert = !original && st.options.convertRmbToUsd && chart.scale
  if (indexed) {
    const n = Number(indexed[2])
    if (indexed[1] === 'value' && convert) return usd.format(toUSD(chart.values[n], convert))
  }
  if (!original && key in st.chartEdits) {
    const text = st.chartEdits[key]
    return field === 'yAxis' && convert ? text.replace(/CNY(?: 10,000)?/g, 'USD') : text
  }
  if (indexed) {
    const n = Number(indexed[2])
    if (indexed[1] === 'value') return String(chart.values[n])
    if (indexed[1] === 'category') return chart.categories[n][t]
    return chart.summary?.[n]?.[t] ?? ''
  }
  if (field === 'yAxis' && convert) return 'USD'
  return chart[field as 'title' | 'xAxis' | 'yAxis' | 'series'][t]
}
export const chartValueLocked = (st: WorkbookState, ch: Chart, field: string) =>
  !!(st.options.convertRmbToUsd && ch.scale && /^value\d+$/.test(field))
export function alertsFor(st: WorkbookState): Alert[] {
  const alerts: Alert[] = []
  const sheets = includedSheets(st)
  for (const s of sheets) {
    const groups = new Map<string, GridCell[]>()
    const cells = visibleCells(s, st.options.includeHiddenRows)
    for (const c of cells) {
      const val = targetText(st, c)
      if (c.zhText && !val.trim() && !st.dismissed.includes(c.id)) {
        alerts.push({
          id: 'omit-' + c.id,
          kind: 'omitted',
          sheetId: s.id,
          cellIds: [c.id],
          label:
            'Omitted ' +
            (c.role === 'footnote' ? 'footnote' : c.role === 'stamp' ? 'stamp' : 'cell') +
            ' · ' +
            c.coord,
          detail: c.zhText,
          restore: c.suggested ?? c.enText,
        })
      } else if (val && c.invariant && !(c.scale && st.options.convertRmbToUsd)) {
        const numeric = c.numeric !== undefined && numericValue(st, c) === c.numeric
        if (!numeric && val !== c.zhText)
          alerts.push({
            id: 'number-' + c.id,
            kind: 'numeric',
            sheetId: s.id,
            cellIds: [c.id],
            label: 'Value mismatch · ' + c.coord,
            detail: c.zhText + ' → ' + val,
            restore: c.zhText,
          })
      }
      if (c.categorical && val) {
        const k = c.col + '|' + c.zhText
        groups.set(k, [...(groups.get(k) ?? []), c])
      }
    }
    for (const [k, group] of groups) {
      const variants = [...new Set(group.map((c) => targetText(st, c)))]
      if (variants.length > 1)
        alerts.push({
          id: 'consistency-' + s.id + k,
          kind: 'consistency',
          sheetId: s.id,
          cellIds: group.map((c) => c.id),
          label: 'Inconsistent translation · ' + group[0].coord.replace(/\d/g, ''),
          detail: group[0].zhText + ' · ' + variants.join(' / '),
          restore: targetText(st, group[0]),
        })
    }
    if (!st.options.includeHiddenRows && (s.hiddenRows.length || s.hiddenCols.length))
      alerts.push({
        id: 'hidden-' + s.id,
        kind: 'hidden',
        sheetId: s.id,
        cellIds: [],
        label: 'Hidden content skipped',
        detail:
          [
            s.hiddenRows.length && s.hiddenRows.length + ' hidden rows',
            s.hiddenCols.length && s.hiddenCols.length + ' hidden columns',
          ]
            .filter(Boolean)
            .join(' and ') +
          ' in ' +
          s.nameEn +
          '.',
      })
  }
  if (sheets.length && st.book.sheets.some((s) => s.hidden && !sheets.includes(s)))
    alerts.push({
      id: 'hidden-sheets',
      kind: 'hidden',
      sheetId: sheets[0].id,
      cellIds: [],
      label: 'Hidden sheet skipped',
      detail: st.book.sheets
        .filter((s) => s.hidden && !sheets.includes(s))
        .map((s) => s.nameEn)
        .join(', '),
    })
  return alerts
}
export function identicalMatches(st: WorkbookState, cell: GridCell, before: string) {
  return includedSheets(st).flatMap((s) =>
    visibleCells(s, st.options.includeHiddenRows)
      .filter(
        (c) =>
          c.id !== cell.id &&
          c.zhText === cell.zhText &&
          (!Object.hasOwn(st.edits, c.id) || st.edits[c.id] === before) &&
          !(c.scale && st.options.convertRmbToUsd)
      )
      .map((c) => ({ sheetId: s.id, cell: c }))
  )
}
