import type { FileReview } from './review/model'

export type Content = string | string[] | string[][]
export type VisualStrategy =
  | 'keep_original_with_caption'
  | 'mermaid_reconstruction'
  | 'text_summary'
export type Asset = 'revenue' | 'risk' | 'flow' | 'metrics' | 'layers'
export type BlockType =
  | 'heading'
  | 'subheading'
  | 'bullets'
  | 'table'
  | 'callout'
  | 'visual'
  | 'mermaid'
  | 'visual_summary'
export interface Box {
  x: number
  y: number
  w: number
  h: number
}
export interface SourceShape {
  id: string
  type: 'title' | 'subtitle' | 'bullets' | 'table' | 'callout' | 'image' | 'footer'
  zhContent: string
  box: Box
  assetSvgKey?: Asset
  header?: boolean
  level?: number
}
export interface TargetBlock {
  id: string
  sourceShapeIds: string[]
  type: BlockType
  enContent: Content
  levels?: number[]
  group?: string
  visualStrategy?: VisualStrategy
  assetSvgKey?: Asset
  caption?: string
  mermaidCode?: string
  isEdited?: boolean
}
export interface DropAlert {
  id: string
  sourceShapeId: string
  label: string
  zhSnippet: string
  suggestedEnTranslation: string
  suggestedBlockType: BlockType
  status: 'unresolved' | 'inserted' | 'dismissed'
}
export interface SlideData {
  index: number
  titleEn: string
  vlmRecommended: boolean
  vlmReason?: string
  sourceShapes: SourceShape[]
  targetBlocksDefault: TargetBlock[]
  targetBlocksVlm?: TargetBlock[]
  dropAlerts: DropAlert[]
  speakerNotes: { zh: string; en: string }
}
export interface DeckData {
  id: string
  theme: 'strategy' | 'operations' | 'technology'
  category: string
  titleZh: string
  titleEn: string
  description: string
  slides: SlideData[]
}
export interface WorkingSlide extends SlideData {
  targetBlocks: TargetBlock[]
  vlmApplied: boolean
  notesEdited?: boolean
}
export interface DeckState extends Omit<DeckData, 'slides'> {
  review: FileReview
  slides: WorkingSlide[]
}
export const displayIndex = (index: number) => String(index).padStart(2, '0')
export function strings(content: Content): string[] {
  return typeof content === 'string' ? [content] : content.flat()
}
