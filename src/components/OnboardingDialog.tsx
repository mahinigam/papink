import { useEffect, useId, useRef } from 'react'
import { BookOpen, Highlighter, ShieldCheck, Sun, X } from 'lucide-react'

interface OnboardingDialogProps {
  open: boolean
  onClose: () => void
}

const TIPS = [
  {
    Icon: Sun,
    title: 'Authentic frontlight',
    detail:
      'Slide up or down along the left edge, press Alt + ↑/↓, or tap the Sun icon for Daylight, Lamp, and Bedtime presets.',
  },
  {
    Icon: BookOpen,
    title: 'Scroll or paginated pages',
    detail:
      'Switch to Paginated in Reading settings (Aa) to turn pages by tapping the left/right edges or using arrow keys.',
  },
  {
    Icon: Highlighter,
    title: 'Highlights & Markdown notes',
    detail:
      'Select any passage in an EPUB to highlight or leave a margin note. Export your notebook as Markdown anytime.',
  },
  {
    Icon: ShieldCheck,
    title: 'Private & offline-ready',
    detail:
      'Your books, bookmarks, and notes stay in this browser—no account, no cloud, and works offline once installed.',
  },
] as const

export function OnboardingDialog({ open, onClose }: OnboardingDialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (open && !dialog.open) dialog.showModal()
    else if (!open && dialog.open) dialog.close()
  }, [open])

  if (!open) return null

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className="sheet-dialog"
    >
      <div className="flex h-full items-center justify-center p-4">
        <div
          className="w-full max-w-md rounded-2xl border p-6 shadow-2xl"
          style={{
            background: 'var(--paper)',
            color: 'var(--ink)',
            borderColor: 'color-mix(in srgb, var(--ink) 14%, transparent)',
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <p
                className="text-[0.62rem] uppercase tracking-[0.2em]"
                style={{ color: 'var(--ink-soft)' }}
              >
                Welcome to Papink
              </p>
              <h2 id={titleId} className="mt-1 font-reading text-2xl">
                A quiet guide
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="chrome-btn"
              aria-label="Close guide"
            >
              <X size={16} />
            </button>
          </div>

          <ul className="mt-5 space-y-3.5">
            {TIPS.map(({ Icon, title, detail }) => (
              <li key={title} className="flex items-start gap-3">
                <div
                  className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border"
                  style={{
                    borderColor:
                      'color-mix(in srgb, var(--ink) 12%, transparent)',
                    background:
                      'color-mix(in srgb, var(--ink) 4%, transparent)',
                  }}
                >
                  <Icon size={15} />
                </div>
                <div>
                  <div className="text-sm font-medium">{title}</div>
                  <p
                    className="mt-0.5 text-xs leading-relaxed"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={onClose}
            className="mt-6 w-full rounded-xl py-2.5 text-sm font-medium transition-opacity hover:opacity-90"
            style={{
              background: 'var(--ink)',
              color: 'var(--paper)',
            }}
          >
            Start reading
          </button>
        </div>
      </div>
    </dialog>
  )
}
