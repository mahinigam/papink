import { ArrowLeft, Loader2, TriangleAlert } from 'lucide-react'
import { usePaperTheme } from '../hooks/usePaperTheme'
import { PaperLayers } from './PaperLayers'

export function ReaderState({
  kind,
  message,
  onClose,
}: {
  kind: 'loading' | 'error'
  message: string
  onClose: () => void
}) {
  const { style } = usePaperTheme()

  return (
    <div className="reader-root" style={style}>
      <div className="paper-sheet">
        <PaperLayers />
        <main className="relative z-10 flex h-full flex-col items-center justify-center gap-4 px-8 text-center">
          {kind === 'loading' ? (
            <Loader2 className="spin" size={22} aria-hidden="true" />
          ) : (
            <TriangleAlert size={22} aria-hidden="true" />
          )}
          <p
            className="max-w-sm text-sm leading-relaxed"
            style={{ color: 'var(--ink-soft)' }}
            role={kind === 'error' ? 'alert' : 'status'}
          >
            {message}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="chrome-btn"
            aria-label="Back to library"
          >
            <ArrowLeft size={18} />
          </button>
        </main>
        <div className="paper-grain" aria-hidden="true" />
        <div className="paper-dim" aria-hidden="true" />
      </div>
    </div>
  )
}
