import { lazy, Suspense, useEffect, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { SpeedInsights } from '@vercel/speed-insights/react'
import { Library } from './components/Library'
import { ReaderState } from './components/ReaderState'
import { Toaster } from './components/Toaster'
import { UpdatePrompt } from './components/UpdatePrompt'
import { usePwa } from './store/pwa'
import { useToasts } from './store/toast'

const Reader = lazy(() =>
  import('./components/Reader').then((module) => ({ default: module.Reader })),
)

type View = { name: 'library' } | { name: 'reader'; bookId: string }

function parseHash(): View {
  const match = window.location.hash.match(/^#\/read\/([^/]+)/)
  if (match) return { name: 'reader', bookId: decodeURIComponent(match[1]) }
  return { name: 'library' }
}

export default function App() {
  const [view, setView] = useState<View>(parseHash)
  const offlineReady = usePwa((state) => state.offlineReady)
  const push = useToasts((state) => state.push)

  useEffect(() => {
    const onHash = () => setView(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    if (!offlineReady) return
    push('Papink is ready offline.')
    usePwa.getState().setOfflineReady(false)
  }, [offlineReady, push])

  const openBook = (id: string) => {
    useToasts.getState().clear()
    window.location.hash = `#/read/${encodeURIComponent(id)}`
  }

  const closeBook = () => {
    window.location.hash = '#/'
  }

  return (
    <>
      {view.name === 'library' ? (
        <Library onOpen={openBook} />
      ) : (
        <Suspense
          fallback={
            <ReaderState
              kind="loading"
              message="Opening your book…"
              onClose={closeBook}
            />
          }
        >
          <Reader bookId={view.bookId} onClose={closeBook} />
        </Suspense>
      )}
      <Toaster />
      <UpdatePrompt />
      <Analytics />
      <SpeedInsights />
    </>
  )
}
