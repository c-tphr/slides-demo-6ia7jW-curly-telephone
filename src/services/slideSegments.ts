import type { DeckState, TargetBlock, WorkingSlide } from '../model'
import type { ReviewSegment } from '../review/model'

export type SlideField = 'text' | 'caption' | 'diagram' | 'notes'
export interface SlideSegment extends ReviewSegment {
  slide: number
  blockId: string
  field: SlideField
  row?: number
  column?: number
  sourceShapeIds: string[]
}

export function segmentId(blockId: string, field: SlideField, row?: number, column?: number) {
  return [blockId, field, row, column].filter((part) => part !== undefined).join(':')
}

export function slideSegments(deck: DeckState): SlideSegment[] {
  const hasNotes = deck.slides.some((s) => s.speakerNotes.zh || s.speakerNotes.en)
  return deck.slides.flatMap((slide) => {
    const segments: SlideSegment[] = []
    const sources = new Map(slide.sourceShapes.map((shape) => [shape.id, shape.zhContent]))
    function add(
      block: TargetBlock,
      field: SlideField,
      target: string,
      label: string,
      sourceShapeIds = block.sourceShapeIds,
      row?: number,
      column?: number
    ) {
      segments.push({
        id: segmentId(block.id, field, row, column),
        blockId: block.id,
        slide: slide.index,
        field,
        row,
        column,
        sourceShapeIds,
        location: 'Slide ' + slide.index + ' · ' + label,
        source: sourceShapeIds
          .map((id) => sources.get(id))
          .filter(Boolean)
          .join('\n'),
        target,
      })
    }
    for (const b of slide.targetBlocks) {
      if (b.type === 'table') {
        let offset = 0
        ;(b.enContent as string[][]).forEach((cells, row) =>
          cells.forEach((value, column) => {
            add(
              b,
              'text',
              value,
              'Table row ' + (row + 1) + ', column ' + (column + 1),
              [b.sourceShapeIds[offset++]],
              row,
              column
            )
          })
        )
      } else if (b.type === 'bullets' || b.type === 'visual_summary') {
        ;(b.enContent as string[]).forEach((value, row) => {
          const bullet = b.type === 'bullets'
          const ids = bullet && b.sourceShapeIds[row] ? [b.sourceShapeIds[row]] : b.sourceShapeIds
          add(b, 'text', value, (bullet ? 'Bullet ' : 'Summary item ') + (row + 1), ids, row)
        })
      } else if (b.type === 'heading' || b.type === 'subheading' || b.type === 'callout') {
        add(
          b,
          'text',
          String(b.enContent),
          { heading: 'Title', subheading: 'Subtitle', callout: 'Callout' }[b.type]
        )
      }
      if (b.caption !== undefined) add(b, 'caption', b.caption, 'Visual caption')
      if (b.mermaidCode !== undefined) add(b, 'diagram', b.mermaidCode, 'Mermaid diagram')
    }
    if (hasNotes) {
      const blockId = 's' + slide.index + '_notes'
      segments.push({
        id: segmentId(blockId, 'notes'),
        blockId,
        field: 'notes',
        slide: slide.index,
        location: 'Slide ' + slide.index + ' · Speaker notes',
        sourceShapeIds: [blockId],
        source: slide.speakerNotes.zh,
        target: slide.speakerNotes.en,
      })
    }
    return segments
  })
}

export function setSlideText(
  slide: WorkingSlide,
  segment: SlideSegment,
  value: string
): WorkingSlide {
  if (segment.field === 'notes') {
    return { ...slide, notesEdited: true, speakerNotes: { ...slide.speakerNotes, en: value } }
  }
  const targetBlocks = slide.targetBlocks.map((block) => {
    if (block.id !== segment.blockId) return block
    const updated = { ...block, isEdited: true }
    if (segment.field === 'caption') updated.caption = value
    else if (segment.field === 'diagram') updated.mermaidCode = value
    else if (segment.row === undefined) updated.enContent = value
    else if (segment.column === undefined) {
      updated.enContent = (block.enContent as string[]).map((text, i) =>
        i === segment.row ? value : text
      )
    } else {
      updated.enContent = (block.enContent as string[][]).map((row, i) =>
        i === segment.row ? row.map((text, j) => (j === segment.column ? value : text)) : row
      )
    }
    return updated
  })
  return { ...slide, targetBlocks }
}
