import type { DocBlock, SourceSentence, TargetSentence } from '../model'

export type SampleSentence =
  | [zh: string, en: string]
  | [
      zh: string,
      en: string,
      options: {
        revisionTag?: SourceSentence['revisionTag']
        commentIds?: string[]
        footnoteRefs?: number[]
      },
    ]

export function sampleBlock(
  id: string,
  pageNumber: number,
  sectionId: string,
  type: DocBlock['type'],
  lines: SampleSentence[],
  metadata: Partial<
    Omit<DocBlock, 'id' | 'pageNumber' | 'sectionId' | 'type' | 'sourceSentences'>
  > = {}
): DocBlock {
  const sourceSentences = lines.map(
    ([zhText, , options], index): SourceSentence => ({
      id: `${id}_s${index + 1}`,
      zhText,
      ...(options?.revisionTag ? { revisionTag: options.revisionTag } : {}),
      ...(options?.footnoteRefs ? { footnoteRefs: options.footnoteRefs } : {}),
    })
  )
  const targetSentencesDefault = lines.map(
    ([, enText, options], index): TargetSentence => ({
      id: `${id}_t${index + 1}`,
      sourceSentenceIds: [sourceSentences[index].id],
      enText,
      ...(options?.commentIds ? { commentIds: options.commentIds } : {}),
      ...(options?.footnoteRefs ? { footnoteRefs: options.footnoteRefs } : {}),
    })
  )
  return { id, pageNumber, sectionId, type, sourceSentences, targetSentencesDefault, ...metadata }
}

export function sampleTable(
  id: string,
  pageNumber: number,
  sectionId: string,
  rows: SampleSentence[][],
  metadata: Parameters<typeof sampleBlock>[5] = {}
): DocBlock {
  return sampleBlock(id, pageNumber, sectionId, 'table', [], {
    ...metadata,
    tableRows: rows.map((row, rowIndex) => ({
      id: `${id}_r${rowIndex + 1}`,
      isHeader: rowIndex === 0,
      cells: row.map(([zhText, enText], columnIndex) => ({
        id: `${id}_r${rowIndex + 1}_c${columnIndex + 1}`,
        zhText,
        enText,
      })),
    })),
  })
}
