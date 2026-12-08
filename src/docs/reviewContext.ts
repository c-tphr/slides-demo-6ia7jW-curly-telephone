import type { LiveBlock } from './model'

/** Resolve both sides of the current alignment, including English continuations of a split. */
export function contextForTargets(block: LiveBlock, targetIds: string[]) {
  const selected = new Set(targetIds)
  const cells = block.tableRows?.flatMap((row) => row.cells).filter((cell) => selected.has(cell.id))
  if (cells?.length) {
    return {
      source: cells.map((cell) => cell.zhText).join('\n'),
      target: cells.map((cell) => cell.enText).join('\n'),
    }
  }

  const sources = new Set<string>()
  let lastSize = -1
  // Alignments are many-to-many. Follow shared source IDs until the group stops growing.
  while (selected.size !== lastSize) {
    lastSize = selected.size
    for (const sentence of block.targetSentences) {
      if (selected.has(sentence.id)) for (const id of sentence.sourceSentenceIds) sources.add(id)
    }
    for (const sentence of block.targetSentences) {
      if (sentence.sourceSentenceIds.some((id) => sources.has(id))) selected.add(sentence.id)
    }
  }
  const targets = block.targetSentences.filter((sentence) => selected.has(sentence.id))
  return {
    source: block.sourceSentences
      .filter((sentence) => sources.has(sentence.id))
      .map((sentence) => sentence.zhText)
      .join(''),
    target: targets
      .map((sentence, index) => (index ? (sentence.joinBefore ?? ' ') : '') + sentence.enText)
      .join(''),
  }
}
