import mermaidUrl from '../../vendor/mermaid/mermaid.min.js?url'
type MermaidAPI = {
  initialize: (options: Record<string, unknown>) => void
  render: (id: string, code: string) => Promise<{ svg: string }>
  parse: (code: string) => Promise<unknown>
}
declare global {
  interface Window {
    mermaid?: MermaidAPI
  }
}
let library: Promise<MermaidAPI> | undefined
function loadMermaid(): Promise<MermaidAPI> {
  if (!library)
    library = new Promise<MermaidAPI>((resolve, reject) => {
      const script = document.createElement('script')
      script.src = mermaidUrl
      script.onload = () => {
        const api = window.mermaid
        if (!api) {
          reject(new Error('The local diagram renderer could not load.'))
          return
        }
        api.initialize({
          startOnLoad: false,
          securityLevel: 'strict',
          theme: 'base',
          fontFamily: 'Arial, sans-serif',
          flowchart: {
            htmlLabels: false,
            useMaxWidth: true,
            diagramPadding: 8,
            nodeSpacing: 24,
            rankSpacing: 34,
          },
          themeVariables: {
            primaryColor: '#e8e5f3',
            primaryBorderColor: '#817893',
            primaryTextColor: '#383442',
            lineColor: '#817893',
            background: '#ffffff',
          },
          xyChart: { width: 650, height: 265 },
          themeCSS: 'svg { font-family: Arial, sans-serif; }',
          suppressErrorRendering: true,
        })
        resolve(api)
      }
      script.onerror = () => {
        library = undefined
        reject(new Error('The local diagram renderer could not load.'))
      }
      document.head.appendChild(script)
    })
  return library
}
let seq = 0
export async function renderDiagram(code: string) {
  const api = await loadMermaid()
  await api.parse(code)
  const id = 'slidesGraph' + ++seq
  try {
    const { svg } = await api.render(id, code)
    return svg
  } finally {
    document.getElementById('d' + id)?.remove()
  }
}
