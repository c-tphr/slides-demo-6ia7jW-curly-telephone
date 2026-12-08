export type DocFormat = 'docx' | 'pdf'
export type ViewportMode = 'continuous' | 'page_by_page'
export type BlockType =
  | 'heading_1'
  | 'heading_2'
  | 'heading_3'
  | 'paragraph'
  | 'list_item'
  | 'table'
  | 'callout_sidebar'
  | 'footnote'
  | 'visual_kept'
  | 'visual_summary'
  | 'official_seal'

export interface SourceSentence {
  id: string
  zhText: string
  revisionTag?: 'inserted' | 'deleted'
  footnoteRefs?: number[]
}
export interface ReviewRun {
  text: string
  kind: 'text' | 'inserted' | 'deleted'
  revisionId?: string
  author?: string
  timestamp?: string
}
export interface ReviewerComment {
  id: string
  blockId: string
  targetId: string
  quote: string
  offset?: number
  text: string
  author: string
  timestamp: string
}
export interface SegmentReview {
  runs?: ReviewRun[]
  comments?: ReviewerComment[]
}
export interface ReviewerSettings {
  author: string
  tracking: boolean
}
export interface TargetSentence {
  review?: SegmentReview
  id: string
  sourceSentenceIds: string[]
  joinBefore?: string
  enText: string
  isEdited?: boolean
  commentIds?: string[]
  footnoteRefs?: number[]
}
export interface TableCell {
  review?: SegmentReview
  id: string
  zhText: string
  enText: string
  isEdited?: boolean
}
export interface DocBlock {
  id: string
  pageNumber: number
  sectionId: string
  type: BlockType
  clauseNumber?: string
  footnoteIndex?: number
  sourceSentences: SourceSentence[]
  targetSentencesDefault: TargetSentence[]
  targetSentencesVlm?: TargetSentence[]
  sourceColumn?: 1 | 2
  // Higher values move a block later in the baseline PDF extraction.
  baselineOrder?: number
  listLevel?: number // 0-based
  listStyle?: 'bullet' | 'number'
  listNumber?: number
  tableRows?: { id: string; isHeader?: boolean; cells: TableCell[] }[]
  visualMeta?: {
    assetSvgKey: string
    captionZh?: string
    captionEn?: string
    summaryBullets?: string[]
    summaryTakeaway?: string
    sealTranscriptionEn?: string
  }
  isRunningHeaderFooter?: boolean
}
export interface DocComment {
  id: string
  pageNumber: number
  blockId: string
  targetSentenceId: string
  author: string
  timestamp: string
  quoteEn: string
  zhText: string
  enText: string
  isEdited?: boolean
}
export interface DocQaAlert {
  id: string
  kind: 'omitted_block' | 'cjk_residue' | 'numbering_or_numeric_mismatch'
  pageNumber: number
  sectionId: string
  blockId?: string
  targetSentenceId?: string // or table cell ID
  label: string
  zhSnippet: string
  offendingToken?: string
  suggestedFix?: string
  status: 'unresolved' | 'resolved' | 'dismissed'
}
export interface DocSection {
  id: string
  titleZh: string
  titleEn: string
  level: 1 | 2
  startPage: number
  endPage: number
  isAppendix?: boolean
}
export interface DocumentData {
  id: string
  filename: string
  format: DocFormat
  titleZh: string
  titleEn: string
  description: string
  pageCount: number
  hasTrackChanges: boolean
  trackChangesCount: number
  vlmRecommendedPages: number[]
  sections: DocSection[]
  blocks: DocBlock[]
  comments: DocComment[]
  qaAlerts: DocQaAlert[]
}
export interface DocOptions {
  includedSectionIds: string[]
  pageRange: string
  vlmPages: number[]
  trackChangesMode: 'final' | 'flag'
  stripRunningHeadersFooters: boolean
}
export interface LiveBlock extends DocBlock {
  targetSentences: TargetSentence[]
  targetType: BlockType
  dismissed?: boolean
}
export interface DocState extends Omit<DocumentData, 'blocks'> {
  blocks: LiveBlock[]
  options: DocOptions
  pages: number[]
  dismissedAlerts: string[]
  reviewer: ReviewerSettings
  archivedEdits: DocEdits
}

export interface ReviewedBlock {
  sentences: TargetSentence[]
  cells: TableCell[]
}
export interface DocEdits {
  reviewed?: Record<string, ReviewedBlock>
  blocks: Record<string, Pick<LiveBlock, 'targetSentences' | 'tableRows' | 'dismissed'>>
  comments: Record<string, string>
}
