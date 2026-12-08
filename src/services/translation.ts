import { decks } from '../data'
import type { DeckState, SlideData, TargetBlock, WorkingSlide } from '../model'

export function coverage(slide: SlideData, blocks: TargetBlock[], history = slide.dropAlerts) {
  const mapped = new Set(blocks.flatMap((b) => b.sourceShapeIds))
  return slide.sourceShapes
    .filter(
      (s) =>
        !mapped.has(s.id) ||
        history.some((a) => a.sourceShapeId === s.id && a.status === 'inserted')
    )
    .map((s) => {
      const alert = history.find((a) => a.sourceShapeId === s.id)
      if (alert) return { ...alert }
      return {
        id: s.id + '_drop',
        sourceShapeId: s.id,
        label: 'Unmapped ' + s.type,
        zhSnippet: s.zhContent,
        suggestedEnTranslation: '',
        suggestedBlockType: 'callout' as const,
        status: 'unresolved' as const,
      }
    })
}
function applyLayout(slide: SlideData, on: boolean): WorkingSlide {
  const targetBlocks = structuredClone(
    on && slide.targetBlocksVlm ? slide.targetBlocksVlm : slide.targetBlocksDefault
  )
  return {
    ...structuredClone(slide),
    targetBlocks,
    vlmApplied: on,
    dropAlerts: coverage(slide, targetBlocks),
  }
}
export const translationService = {
  async translateDeck(deckId: string, vlmSlideIndices: number[]): Promise<WorkingSlide[]> {
    const deck = decks.find((d) => d.id === deckId)
    if (!deck) throw new Error('The selected deck is unavailable.')
    return deck.slides.map((slide) => applyLayout(slide, vlmSlideIndices.includes(slide.index)))
  },
  reprocess(slide: WorkingSlide, on = true): WorkingSlide {
    const next = applyLayout(slide, on)
    next.targetBlocks = next.targetBlocks.map((b) => {
      const edited = slide.targetBlocks.find((old) => old.id === b.id && old.isEdited)
      return edited
        ? {
            ...b,
            enContent: edited.enContent,
            caption: edited.caption,
            mermaidCode: edited.mermaidCode,
            isEdited: true,
          }
        : b
    })
    next.targetBlocks.push(
      ...slide.targetBlocks.filter((b) =>
        slide.dropAlerts.some((a) => a.status === 'inserted' && a.id === b.id)
      )
    )
    next.dropAlerts = coverage(slide, next.targetBlocks, slide.dropAlerts)
    return next
  },
  resolve(slide: WorkingSlide, id: string, action: 'inserted' | 'dismissed'): WorkingSlide {
    const alert = slide.dropAlerts.find((a) => a.id === id && a.status === 'unresolved')
    if (!alert) return slide
    const targetBlocks =
      action === 'inserted'
        ? [
            ...slide.targetBlocks,
            {
              id: alert.id,
              sourceShapeIds: [alert.sourceShapeId],
              type: alert.suggestedBlockType,
              enContent: alert.suggestedEnTranslation,
            },
          ]
        : slide.targetBlocks
    return {
      ...slide,
      targetBlocks,
      dropAlerts: coverage(
        slide,
        targetBlocks,
        slide.dropAlerts.map((a) => (a.id === id ? { ...a, status: action } : a))
      ),
    }
  },
}
export const omissions = (state: DeckState) =>
  state.slides.flatMap((s) => s.dropAlerts).filter((a) => a.status === 'unresolved').length
