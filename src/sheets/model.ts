import type { FileReview } from '../review/model'

export type CellRole = 'title' | 'section' | 'header' | 'data' | 'total' | 'footnote' | 'stamp'
export type Fill = 'green' | 'amber' | 'red'
export type Scale = 'yuan' | 'wan_yuan'
export type Pair = [zh: string, en: string]

export interface GridCell {
  id: string
  sourceCellId: string
  coord: string
  row: number
  col: number
  zhText: string
  enText: string
  rowSpan?: number
  colSpan?: number
  role?: CellRole
  fill?: Fill
  numeric?: number
  scale?: Scale
  currencyHeader?: Scale
  invariant?: boolean
  categorical?: boolean
  suggested?: string
  plainCol?: number
}
export interface CellComment {
  cellId: string
  coord: string
  zhText: string
  enText: string
}
export interface Chart {
  id: string
  sourceRegionId: string
  strategy: 'chart_to_chart' | 'text_summary'
  title: Pair
  xAxis: Pair
  yAxis: Pair
  series: Pair
  categories: Pair[]
  values: number[]
  second?: { series: Pair; values: number[]; axis: Pair }
  summary?: Pair[]
  scale?: Scale
}
export interface FormSection {
  headingId: string
  mode: 'table' | 'kv'
  rows: number[]
  start: number
  end: number
}
export interface SheetData {
  id: string
  nameZh: string
  nameEn: string
  kind: 'table' | 'form' | 'dashboard'
  colWidths: number[]
  cells: GridCell[]
  hidden?: boolean
  hiddenRows: number[]
  hiddenCols: number[]
  freezeRows: number
  freezeCols: number
  comments: CellComment[]
  charts: Chart[]
  recommend?: string
  sections?: FormSection[]
}
export interface WorkbookData {
  id: string
  filename: string
  titleEn: string
  titleZh: string
  description: string
  shortName: string
  sheets: SheetData[]
}
export interface Options {
  includedSheetIds: string[]
  vlmSheetIds: string[]
  includeHiddenSheets: boolean
  includeHiddenRows: boolean
  convertRmbToUsd: boolean
}
export interface WorkbookState {
  review?: FileReview
  book: WorkbookData
  options: Options
  edits: Record<string, string>
  commentEdits: Record<string, string>
  chartEdits: Record<string, string>
  dismissed: string[]
}
export interface Alert {
  id: string
  kind: 'omitted' | 'numeric' | 'hidden' | 'consistency'
  sheetId: string
  cellIds: string[]
  label: string
  detail: string
  restore?: string
}
export const colLetter = (col: number) => String.fromCharCode(65 + col)
export const cellKey = (sheet: string, row: number, col: number) =>
  sheet + '_' + colLetter(col) + (row + 1)
