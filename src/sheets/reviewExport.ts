import type { Cell } from 'exceljs'
import { feedbackFor, formatFeedback, type FeedbackEntry } from '../review/model'
import type { WorkbookState } from './model'
import { sheetReviewSegments } from './review'

/** Each native cell note can hold feedback on its value and on its translated source note.
 * Chart field feedback uses a summary cell or the labeled cell above its image. */
export function workbookFeedback(state: WorkbookState) {
  const bySegment = new Map<string, FeedbackEntry[]>()
  if (state.review && Object.keys(state.review.segments).length) {
    for (const entry of feedbackFor(state.review, sheetReviewSegments(state))) {
      const list = bySegment.get(entry.segment.id) ?? []
      list.push(entry)
      bySegment.set(entry.segment.id, list)
    }
  }
  return bySegment
}

export function addFeedbackNote(
  cell: Cell,
  entries: FeedbackEntry[],
  authors: Map<string, string>
) {
  if (!entries.length) return
  const existing = typeof cell.note === 'string' ? cell.note : ''
  cell.note = [existing, ...entries.map(formatFeedback)].filter(Boolean).join('\n\n')
  authors.set(cell.address, entries[0].author)
}

export const xlsxType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** ExcelJS 4.4 writes every note's native author as "Author". Keep its valid note text,
 * VML drawings and relationships, and assign the individual author IDs in the comment parts. */
export async function withNoteAuthors(
  bytes: ArrayBuffer,
  sheetAuthors: Map<number, Map<string, string>>
) {
  if (!sheetAuthors.size) return new Blob([bytes], { type: xlsxType })
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(bytes)
  const parser = new DOMParser(),
    xml = new XMLSerializer()
  for (const [sheetId, authors] of sheetAuthors) {
    const path = 'xl/comments' + sheetId + '.xml'
    const part = zip.file(path)
    if (!part) throw new Error('Could not find the worksheet review notes.')
    const doc = parser.parseFromString(await part.async('string'), 'application/xml')
    const ns = doc.documentElement.namespaceURI
    const authorList = doc.getElementsByTagNameNS(ns, 'authors')[0]
    if (!authorList) throw new Error('Could not read worksheet note authors.')
    const ids = new Map(Array.from(authorList.children, (el, i) => [el.textContent ?? '', i]))
    for (const note of doc.getElementsByTagNameNS(ns, 'comment')) {
      const name = authors.get(note.getAttribute('ref') ?? '')
      if (!name) continue
      let index = ids.get(name)
      if (index === undefined) {
        index = authorList.children.length
        const author = doc.createElementNS(ns, 'author')
        author.textContent = name
        authorList.append(author)
        ids.set(name, index)
      }
      note.setAttribute('authorId', String(index))
    }
    zip.file(path, xml.serializeToString(doc))
  }
  return zip.generateAsync({ type: 'blob', mimeType: xlsxType, compression: 'DEFLATE' })
}
