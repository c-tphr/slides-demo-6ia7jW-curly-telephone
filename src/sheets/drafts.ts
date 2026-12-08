import { createFileReview, validFileReview } from '../review/model'
import type { Options, WorkbookData, WorkbookState } from './model'

const observed = new Map<string, string | null>()
const key = (id: string) => 'workbench-sheets:draft:v1:' + id

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function stringList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function editMap(value: unknown): value is Record<string, string> {
  return object(value) && Object.values(value).every((item) => typeof item === 'string')
}

function validOptions(value: unknown, book: WorkbookData): value is Options {
  if (!object(value)) return false
  const { includedSheetIds, vlmSheetIds } = value
  const ids = new Set(book.sheets.map((sheet) => sheet.id))
  return (
    stringList(includedSheetIds) &&
    includedSheetIds.every((id) => ids.has(id)) &&
    stringList(vlmSheetIds) &&
    vlmSheetIds.every((id) => ids.has(id)) &&
    typeof value.includeHiddenSheets === 'boolean' &&
    typeof value.includeHiddenRows === 'boolean' &&
    typeof value.convertRmbToUsd === 'boolean' &&
    book.sheets.some(
      (sheet) => includedSheetIds.includes(sheet.id) && (!sheet.hidden || value.includeHiddenSheets)
    )
  )
}

export function readWorkbookDraft(book: WorkbookData): WorkbookState | undefined {
  const raw = localStorage.getItem(key(book.id))
  if (raw === null) {
    observed.set(book.id, null)
    return
  }
  const parsed: unknown = JSON.parse(raw)
  if (
    !object(parsed) ||
    !validOptions(parsed.options, book) ||
    !editMap(parsed.edits) ||
    !editMap(parsed.commentEdits) ||
    !editMap(parsed.chartEdits) ||
    !stringList(parsed.dismissed) ||
    (parsed.review !== undefined && !validFileReview(parsed.review))
  )
    throw new Error('The saved edits could not be read.')
  observed.set(book.id, raw)
  return {
    book,
    options: parsed.options,
    review: validFileReview(parsed.review) ? parsed.review : createFileReview(),
    edits: parsed.edits,
    commentEdits: parsed.commentEdits,
    chartEdits: parsed.chartEdits,
    dismissed: parsed.dismissed,
  }
}

export function writeWorkbookDraft(state: WorkbookState): 'saved' | 'conflict' {
  const { book, ...draft } = state
  const next = JSON.stringify(draft)
  const current = localStorage.getItem(key(book.id))
  if (current !== next) {
    if (current !== (observed.get(book.id) ?? null)) return 'conflict'
    localStorage.setItem(key(book.id), next)
  }
  observed.set(book.id, next)
  return 'saved'
}
