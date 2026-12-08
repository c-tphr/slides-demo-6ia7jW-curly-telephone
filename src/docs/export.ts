import type { DocComment, DocState, LiveBlock, TargetSentence } from './model'
import { targetPageBlocks } from './services'

/** Controls imported comments. Authored translation feedback always travels in the Word file. */
export type DocExportOptions = { includeComments?: boolean }

export function exportContent(
  state: DocState,
  { includeComments = true }: DocExportOptions,
  wordReview = false
) {
  const pages = state.pages.map((page) =>
    targetPageBlocks(state, page).filter(
      (block) =>
        block.targetSentences.some(
          (s) =>
            s.enText.trim() ||
            (wordReview &&
              (s.review?.runs?.length || s.review?.comments?.length || s.footnoteRefs?.length))
        ) ||
        block.tableRows?.length ||
        (block.visualMeta &&
          ['visual_kept', 'visual_summary', 'official_seal'].includes(block.targetType))
    )
  )
  const notes = new Map<number, LiveBlock>()
  const comments = new Map<string, DocComment[]>()
  for (const block of pages.flat()) {
    if (block.targetType === 'footnote' && block.footnoteIndex !== undefined)
      notes.set(block.footnoteIndex, block)
    if (includeComments) {
      for (const comment of state.comments.filter((c) => c.blockId === block.id)) {
        const anchor =
          block.targetSentences.find((s) => s.id === comment.targetSentenceId) ??
          block.targetSentences.find((s) => s.commentIds?.includes(comment.id))
        if (anchor) comments.set(anchor.id, [...(comments.get(anchor.id) ?? []), comment])
      }
    }
  }
  return { pages, notes, comments }
}

export type ExportContent = ReturnType<typeof exportContent>

export function revisionOf(block: LiveBlock, sentence: TargetSentence, state: DocState) {
  if (state.options.trackChangesMode !== 'flag') return
  const sources = block.sourceSentences.filter((s) => sentence.sourceSentenceIds.includes(s.id))
  const tag = sources[0]?.revisionTag
  if (tag && sources.every((s) => s.revisionTag === tag)) return tag
}

function tableCell(text: string) {
  return text.replace(/\\/g, '\\\\').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>')
}

function quote(text: string) {
  return text
    .split(/\r?\n/)
    .map((line) => '> ' + line)
    .join('\n')
}

export function toMarkdown(state: DocState, options: DocExportOptions = {}) {
  const { pages, notes, comments } = exportContent(state, options)
  const chunks: string[] = []
  const list: string[] = []
  function flushList() {
    if (list.length) chunks.push(list.splice(0).join('\n'))
  }
  for (const block of pages.flat()) {
    const sentences = block.targetSentences.map((s) => {
      const revision = revisionOf(block, s, state)
      const tag =
        revision === 'deleted' ? '[Deleted] ' : revision === 'inserted' ? '[Inserted] ' : ''
      return (
        tag +
        s.enText +
        (s.footnoteRefs ?? [])
          .filter((n) => notes.has(n))
          .map((n) => '[^' + n + ']')
          .join('')
      )
    })
    const text = sentences
      .map((s, i) => (i ? (block.targetSentences[i].joinBefore ?? ' ') : '') + s)
      .join('')
    if (block.targetType !== 'list_item') flushList()
    switch (block.targetType) {
      case 'heading_1':
      case 'heading_2':
      case 'heading_3':
        chunks.push('#'.repeat(Number(block.targetType.slice(-1))) + ' ' + text)
        break
      case 'list_item': {
        const indent = '    '.repeat(block.listLevel ?? 0)
        const marker = block.listStyle === 'number' ? (block.listNumber ?? 1) + '. ' : '- '
        list.push(indent + marker + text.replace(/\n/g, '\n' + indent + ' '.repeat(marker.length)))
        break
      }
      case 'table': {
        const rows = block.tableRows ?? []
        if (rows.length) {
          const line = (values: string[]) => '| ' + values.join(' | ') + ' |'
          const data = rows.map((row) => line(row.cells.map((cell) => tableCell(cell.enText))))
          if (!rows[0].isHeader) data.unshift(line(rows[0].cells.map(() => '')))
          data.splice(1, 0, line(rows[0].cells.map(() => '---')))
          chunks.push(data.join('\n'))
        }
        break
      }
      case 'footnote':
        chunks.push('[^' + block.footnoteIndex + ']: ' + text.replace(/\n/g, '\n    '))
        break
      case 'visual_summary':
        chunks.push(quote('[!summary]\n' + sentences.map((s) => '- ' + s).join('\n')))
        break
      case 'official_seal':
      case 'visual_kept':
      case 'callout_sidebar':
        chunks.push(quote('[!info]\n' + text))
        break
      default:
        chunks.push(text)
    }
    for (const s of block.targetSentences) {
      for (const c of comments.get(s.id) ?? []) {
        flushList()
        chunks.push(quote('[!note] Comment (' + c.author + '): ' + c.enText))
      }
    }
  }
  flushList()
  return chunks.join('\n\n') + '\n'
}

export async function toDocx(state: DocState, options: DocExportOptions = {}): Promise<Blob> {
  const { writeWord } = await import('./word')
  return writeWord(state, exportContent(state, options, true))
}

export const docExportService = { toMarkdown, toDocx }
