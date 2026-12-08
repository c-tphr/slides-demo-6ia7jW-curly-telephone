import {
  AlignmentType,
  BorderStyle,
  CommentRangeEnd,
  CommentRangeStart,
  CommentReference,
  DeletedTextRun,
  Document,
  FootnoteReferenceRun,
  HeadingLevel,
  ImageRun,
  InsertedTextRun,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
  type ICommentOptions,
  type ISectionOptions,
  type ParagraphChild,
} from 'docx'
import { rasterize } from '../services/rasterize'
import { revisionOf, type ExportContent } from './export'
import type { DocState, LiveBlock, TargetSentence } from './model'
import { docVisualSvg } from './visuals'

const headings = {
  heading_1: HeadingLevel.HEADING_1,
  heading_2: HeadingLevel.HEADING_2,
  heading_3: HeadingLevel.HEADING_3,
}
const edge = { style: BorderStyle.SINGLE, size: 4, color: 'CCDAE2' }
const shade = (fill: string) => ({ type: ShadingType.CLEAR, fill })

function translatedTable(block: LiveBlock) {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: edge,
      bottom: edge,
      left: edge,
      right: edge,
      insideHorizontal: edge,
      insideVertical: edge,
    },
    margins: { top: 70, bottom: 70, left: 100, right: 100 },
    rows: (block.tableRows ?? []).map(
      (row) =>
        new TableRow({
          tableHeader: row.isHeader,
          cantSplit: true,
          children: row.cells.map(
            (c) =>
              new TableCell({
                shading: row.isHeader ? shade('DCEBF2') : undefined,
                children: c.enText.split(/\r?\n/).map(
                  (text) =>
                    new Paragraph({
                      spacing: { after: 30 },
                      children: [new TextRun({ text, bold: row.isHeader })],
                    })
                ),
              })
          ),
        })
    ),
  })
}

async function figure(block: LiveBlock) {
  const { assetSvgKey, captionZh } = block.visualMeta!
  const { data, ratio } = await rasterize(docVisualSvg(assetSvgKey))
  const width = block.targetType === 'official_seal' ? 142 : Math.min(565, 310 * ratio)
  const title = block.targetSentences[0]?.enText || captionZh || 'Document figure'
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    keepNext: true,
    children: [
      new ImageRun({
        data,
        type: 'png',
        transformation: { width, height: width / ratio },
        altText: { name: title, title, description: captionZh || title },
      }),
    ],
  })
}

export async function writeWord(state: DocState, content: ExportContent): Promise<Blob> {
  const wordComments: ICommentOptions[] = []
  let revisionId = 0
  const exportedAt = new Date().toISOString()

  function sentenceRuns(block: LiveBlock, sentence: TargetSentence): ParagraphChild[] {
    const starts: CommentRangeStart[] = []
    const ends: ParagraphChild[] = []
    for (const c of content.comments.get(sentence.id) ?? []) {
      const id = wordComments.length
      wordComments.push({
        id,
        author: c.author,
        date: new Date(c.timestamp),
        children: c.enText.split(/\r?\n/).map((text) => new Paragraph(text)),
      })
      starts.push(new CommentRangeStart(id))
      // OOXML requires the reference inside a text run, after the end of its range.
      const ref = new TextRun({ style: 'CommentReference' })
      ref.addChildElement(new CommentReference(id))
      ends.unshift(new CommentRangeEnd(id), ref)
    }
    const revision = revisionOf(block, sentence, state)
    const text: ParagraphChild[] = sentence.enText.split(/\r?\n/).map((line, i) => {
      const opts = { text: line, break: i ? 1 : undefined }
      if (!revision) return new TextRun(opts)
      const change = { ...opts, id: ++revisionId, author: 'Workbench Docs', date: exportedAt }
      return revision === 'inserted' ? new InsertedTextRun(change) : new DeletedTextRun(change)
    })
    const refs = (sentence.footnoteRefs ?? []).filter((index) => content.notes.has(index))
    return [...starts, ...text, ...ends, ...refs.map((n) => new FootnoteReferenceRun(n))]
  }

  function blockRuns(block: LiveBlock) {
    return block.targetSentences.flatMap((s, i) => {
      const separator = i ? (s.joinBefore ?? ' ') : ''
      return [...(separator ? [new TextRun(separator)] : []), ...sentenceRuns(block, s)]
    })
  }

  const footnotes = Object.fromEntries(
    Array.from(content.notes, ([id, note]) => [
      id,
      { children: [new Paragraph({ children: [new TextRun(' '), ...blockRuns(note)] })] },
    ])
  )
  const sections: ISectionOptions[] = []
  let listInstance = 0
  for (const page of content.pages) {
    const children: (Paragraph | Table)[] = []
    let inList = false
    for (const block of page) {
      const kind = block.targetType
      if (kind === 'footnote') continue
      if (kind === 'list_item' && !inList) listInstance++
      inList = kind === 'list_item'
      if (kind === 'table') {
        children.push(translatedTable(block))
      } else if (kind === 'visual_summary') {
        if (block.visualMeta) children.push(await figure(block))
        block.targetSentences.forEach((s, i) =>
          children.push(
            new Paragraph({
              spacing: { before: 24, after: 36 },
              shading: shade('EDF5F8'),
              bullet: i ? { level: 0 } : undefined,
              children: sentenceRuns(block, s),
            })
          )
        )
      } else {
        if ((kind === 'visual_kept' || kind === 'official_seal') && block.visualMeta)
          children.push(await figure(block))
        const level = block.listLevel ?? 0
        children.push(
          new Paragraph({
            heading:
              kind === 'heading_1' || kind === 'heading_2' || kind === 'heading_3'
                ? headings[kind]
                : undefined,
            numbering:
              kind === 'list_item' && block.listStyle === 'number'
                ? { reference: 'document-steps', instance: listInstance, level }
                : undefined,
            bullet: kind === 'list_item' && block.listStyle !== 'number' ? { level } : undefined,
            shading: kind === 'callout_sidebar' ? shade('EDF5F8') : undefined,
            children: blockRuns(block),
          })
        )
      }
    }
    if (children.length)
      sections.push({
        properties: {
          page: {
            size: { width: 11906, height: 16838 },
            margin: { left: 1200, right: 1200, top: 1200, bottom: 1200 },
          },
        },
        children,
      })
  }

  const document = new Document({
    title: state.titleEn,
    creator: 'Workbench Docs',
    sections,
    styles: {
      default: {
        document: {
          run: { font: 'Calibri', size: 22, color: '243746' },
          paragraph: { spacing: { after: 120, line: 276 } },
        },
      },
    },
    footnotes,
    comments: wordComments.length ? { children: wordComments } : undefined,
    numbering: {
      config: [
        {
          reference: 'document-steps',
          levels: Array.from({ length: 9 }, (_, level) => ({
            level,
            format: LevelFormat.DECIMAL,
            text: '%' + (level + 1) + '.',
            alignment: AlignmentType.START,
            style: { paragraph: { indent: { left: (level + 1) * 360, hanging: 280 } } },
          })),
        },
      ],
    },
  })
  return Packer.toBlob(document)
}
