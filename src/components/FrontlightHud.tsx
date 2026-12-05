import { Sun } from 'lucide-react'

interface FrontlightHudProps {
  visible: boolean
  percent: number
}

export function FrontlightHud({ visible, percent }: FrontlightHudProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={[
        'frontlight-hud pointer-events-none fixed left-4 top-1/2 z-50 -translate-y-1/2',
        'flex flex-col items-center gap-2 rounded-full px-2.5 py-3',
        'border border-[color-mix(in_srgb,var(--ink)_14%,transparent)]',
        'bg-[color-mix(in_srgb,var(--paper)_92%,transparent)] text-[var(--ink)]',
        'shadow-[0_6px_20px_rgba(0,0,0,0.14)] backdrop-blur-sm',
        'transition-opacity duration-200',
        visible ? 'opacity-100' : 'opacity-0',
      ].join(' ')}
    >
      <Sun className="h-3.5 w-3.5 text-[var(--ink-soft)]" aria-hidden="true" />
      <div className="relative h-24 w-1 overflow-hidden rounded-full bg-[color-mix(in_srgb,var(--ink)_14%,transparent)]">
        <div
          className="absolute inset-x-0 bottom-0 rounded-full bg-[var(--ink)]"
          style={{ height: `${percent}%` }}
        />
      </div>
      <span className="font-mono text-[11px] leading-none tabular-nums">
        {percent}%
      </span>
    </div>
  )
}
