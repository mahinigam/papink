import { RefreshCw, X } from 'lucide-react'
import { usePwa } from '../store/pwa'

export function UpdatePrompt() {
  const needRefresh = usePwa((state) => state.needRefresh)
  const update = usePwa((state) => state.update)

  if (!needRefresh) return null

  return (
    <div
      className="fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-[95] mx-auto flex w-[min(92vw,26rem)] items-center gap-3 rounded-2xl border px-4 py-3 text-sm shadow-2xl"
      style={{
        background: 'var(--paper, #e8e6e0)',
        color: 'var(--ink, #23231f)',
        borderColor: 'color-mix(in srgb, var(--ink, #23231f) 12%, transparent)',
      }}
      role="status"
    >
      <RefreshCw size={15} className="shrink-0 opacity-70" />
      <span className="flex-1">A new version is ready.</span>
      <button
        type="button"
        className="font-medium underline underline-offset-2"
        onClick={() => void update?.()}
      >
        Reload
      </button>
      <button
        type="button"
        aria-label="Dismiss"
        className="grid h-6 w-6 shrink-0 place-items-center rounded-full opacity-60 hover:opacity-100"
        onClick={() => usePwa.getState().setNeedRefresh(false)}
      >
        <X size={14} />
      </button>
    </div>
  )
}
