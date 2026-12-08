import {
  createFileReview,
  editFileReview,
  type ReviewSegment,
  type RevisionStamp,
} from '../review/model'
import type { Chart, GridCell, SheetData, WorkbookState } from './model'
import { chartText, hasVision, includedSheets, targetText, visibleCells } from './services'

export interface SheetReviewSegment extends ReviewSegment {
  sheetId: string
  anchorId: string
  key: string
  kind: 'cell' | 'note' | 'chart'
  cell?: GridCell
  chart?: Chart
  field?: string
}

export const noteReviewId = (cellId: string) => 'note:' + cellId
export const chartReviewId = (chart: Chart, field: string) => 'chart:' + chart.id + ':' + field

function cellSegment(state: WorkbookState, sheet: SheetData, cell: GridCell): SheetReviewSegment {
  const scale = cell.scale ?? cell.currencyHeader
  const converted = state.options.convertRmbToUsd && !!scale
  const units = converted ? ' · Source unit ' + (scale === 'wan_yuan' ? '10,000 CNY' : 'CNY') : ''
  return {
    reviewText: converted ? (state.edits[cell.id] ?? cell.enText) : undefined,
    id: cell.id,
    kind: 'cell',
    sheetId: sheet.id,
    key: cell.id,
    anchorId: cell.id,
    cell,
    location: sheet.nameEn + ' · Cell ' + cell.coord + units,
    source: cell.zhText,
    target: targetText(state, cell),
  }
}

export function sheetReviewSegments(state: WorkbookState): SheetReviewSegment[] {
  return includedSheets(state).flatMap((sheet) => {
    const cells = visibleCells(sheet, state.options.includeHiddenRows)
    const items = cells.map((c) => cellSegment(state, sheet, c))
    const visibleIds = new Set(cells.map((c) => c.id))
    for (const note of sheet.comments) {
      if (!visibleIds.has(note.cellId)) continue
      items.push({
        id: noteReviewId(note.cellId),
        kind: 'note',
        sheetId: sheet.id,
        key: note.cellId,
        anchorId: note.cellId,
        location: sheet.nameEn + ' · Cell ' + note.coord + ' comment',
        source: note.zhText,
        target: state.commentEdits[note.cellId] ?? note.enText,
      })
    }
    if (!hasVision(state, sheet)) return items
    const originalUnits = state.options.convertRmbToUsd
      ? { ...state, options: { ...state.options, convertRmbToUsd: false } }
      : state
    for (const chart of sheet.charts) {
      const fields =
        chart.strategy === 'text_summary'
          ? ['title', ...(chart.summary ?? []).map((_, i) => 'summary' + i)]
          : [
              'title',
              'xAxis',
              'yAxis',
              'series',
              ...chart.categories.flatMap((_, i) => ['category' + i, 'value' + i]),
            ]
      for (const field of fields) {
        const labels: Record<string, string> = {
          title: 'Title',
          xAxis: 'Horizontal axis',
          yAxis: 'Vertical axis',
          series: 'Legend',
        }
        const label =
          labels[field] ??
          field.replace(
            /^(category|value|summary)(\d+)$/,
            (_, word: string, n: string) =>
              word[0].toUpperCase() + word.slice(1) + ' ' + (Number(n) + 1)
          )
        items.push({
          reviewText:
            chart.scale && state.options.convertRmbToUsd
              ? chartText(originalUnits, chart, field)
              : undefined,
          id: chartReviewId(chart, field),
          kind: 'chart',
          sheetId: sheet.id,
          key: chart.id + '.' + field,
          anchorId: chart.sourceRegionId,
          chart,
          field,
          location: sheet.nameEn + ' · ' + chart.title[1] + ' · ' + label,
          source: chartText(state, chart, field, true),
          target: chartText(state, chart, field),
        })
      }
    }
    return items
  })
}

/** Currency headers are stored in source units. Review markup stays stable across display conversion. */
export function storeSheetEnglish(
  state: WorkbookState,
  segment: SheetReviewSegment,
  value: string,
  stamp?: RevisionStamp,
  decision = false
): WorkbookState {
  const { cell, key, kind } = segment
  const area = kind === 'cell' ? 'edits' : kind === 'note' ? 'commentEdits' : 'chartEdits'
  const before = state[area][key] ?? segment.reviewText ?? segment.target
  const unit =
    cell?.currencyHeader ?? (segment.field === 'yAxis' ? segment.chart?.scale : undefined)
  const next =
    !decision && unit && state.options.convertRmbToUsd
      ? value.replace(/USD/g, unit === 'wan_yuan' ? 'CNY 10,000' : 'CNY')
      : value
  const review = state.review ?? createFileReview()
  return {
    ...state,
    [area]: { ...state[area], [key]: next },
    review: decision
      ? review
      : editFileReview(review, { ...segment, target: before, reviewText: before }, next, stamp),
  }
}

export function changeReviewedCells(state: WorkbookState, changes: Map<GridCell, string>) {
  let next = state
  const ids = new Map(state.book.sheets.flatMap((s) => s.cells.map((c) => [c.id, s] as const)))
  for (const [cell, value] of changes) {
    const segment = cellSegment(next, ids.get(cell.id)!, cell)
    next = storeSheetEnglish(next, segment, value)
  }
  return next
}
