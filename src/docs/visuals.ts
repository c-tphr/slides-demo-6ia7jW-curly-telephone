import architecture from './samples/architecture.svg?raw'
import governanceCycle from './samples/governance-cycle.svg?raw'
import seal from './samples/seal.svg?raw'
import labelFont from './samples/figure-labels.woff2?inline'

const visuals: Record<string, string> = {
  architecture,
  'governance-cycle': governanceCycle,
  seal,
}

// Standalone SVG images cannot inherit the document's bundled Chinese font.
const fontFace = `<style>@font-face{font-family:"Workbench Figure SC";src:url("${labelFont}") format("woff2")}</style>`

export function docVisualSvg(key: string): string {
  return visuals[key]?.replace('<defs>', `<defs>${fontFace}`) ?? ''
}
