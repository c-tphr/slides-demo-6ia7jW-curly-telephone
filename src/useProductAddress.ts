import { useEffect, useRef } from 'react'
import type { Product } from './Workbench'
import type { Stage } from './components/AppShell'

/** Keep a shareable source link while the editor owns its in-document navigation. */
export function useProductAddress(product: Product, stage: Stage, sourceId?: string) {
  const first = useRef(true)
  useEffect(() => {
    // A source lookup can briefly show the library while the document loads.
    if (!(first.current && stage === 'library')) {
      const hash = '#/' + product + (stage === 'library' || !sourceId ? '' : '/' + sourceId)
      if (window.location.hash !== hash) window.history.replaceState(null, '', hash)
    }
    first.current = false
  }, [product, stage, sourceId])
}
