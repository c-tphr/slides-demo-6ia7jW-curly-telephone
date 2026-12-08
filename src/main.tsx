import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Workbench, type Product } from './Workbench'
import './style.css'
import './shell.css'
import './library.css'
import './workbench.css'

const Docs = lazy(() => import('./docs/DocsApp'))
const Slides = lazy(() => import('./SlidesApp'))
const Sheets = lazy(() => import('./sheets/SheetsApp'))

const products = { docs: Docs, slides: Slides, sheets: Sheets }

function App() {
  const [{ hash, visit }, setLocation] = useState(() => ({ hash: window.location.hash, visit: 0 }))
  useEffect(() => {
    const navigate = () =>
      setLocation((last) => ({ hash: window.location.hash, visit: last.visit + 1 }))
    window.addEventListener('hashchange', navigate)
    return () => window.removeEventListener('hashchange', navigate)
  }, [])
  const upload = useRef<{ route: string; file: File }>()
  const route = /^#\/(docs|slides|sheets)(?:\/([a-z0-9-]+))?\/?$/i.exec(hash)
  const onHome = () => {
    window.location.hash = '/'
  }
  function launch(product: Product, id: string, file?: File) {
    const route = '#/' + product + '/' + id
    upload.current = file ? { route, file } : undefined
    window.location.hash = route
  }
  if (!route) {
    upload.current = undefined
    return <Workbench launch={launch} />
  }
  const ProductApp = products[route[1].toLowerCase() as Product]
  const initialSource = upload.current?.route === hash ? upload.current.file : route[2]
  return (
    <Suspense
      fallback={
        <p role="status" className="launch-loading">
          Opening workspace…
        </p>
      }
    >
      <ProductApp key={visit} initialSource={initialSource} onHome={onHome} />
    </Suspense>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
