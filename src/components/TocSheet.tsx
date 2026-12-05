import { useId } from 'react'
import { X } from 'lucide-react'
import type { TocEntry } from '../lib/epub'
import { Sheet } from './Sheet'

export function TocSheet({
  open,
  onClose,
  items,
  active,
  onSelect,
  title,
}: {
  open: boolean
  onClose: () => void
  items: TocEntry[]
  active: number
  onSelect: (item: TocEntry) => void
  title: string
}) {
  const titleId = useId()

  return (
    <Sheet open={open} onClose={onClose} side="left" labelledBy={titleId}>
      <header
        className="flex items-center justify-between border-b px-5 py-4"
        style={{
          borderColor: 'color-mix(in srgb, var(--ink) 10%, transparent)',
        }}
      >
        <div className="min-w-0">
          <h2 id={titleId} className="font-reading text-lg leading-none">
            Contents
          </h2>
          <p
            className="mt-1 line-clamp-1 text-[0.62rem] uppercase tracking-[0.18em]"
            style={{ color: 'var(--ink-soft)' }}
          >
            {title}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="chrome-btn"
          aria-label="Close contents"
        >
          <X size={17} />
        </button>
      </header>

      <nav
        className="flex-1 overflow-y-auto overscroll-contain px-2 py-3"
        aria-label="Contents"
      >
        {items.length === 0 ? (
          <p className="px-3 py-6 text-sm" style={{ color: 'var(--ink-soft)' }}>
            No chapter list was found in this book.
          </p>
        ) : (
          <ol>
            {items.map((item, index) => {
              const isActive = item.section === active
              return (
                <li key={`${item.section}-${item.anchor ?? ''}-${index}`}>
                  <button
                    type="button"
                    onClick={() => onSelect(item)}
                    className="toc-item flex w-full items-baseline gap-3 rounded-lg px-3 py-2 text-left text-[0.82rem]"
                    style={
                      isActive
                        ? { color: 'var(--ink)', fontWeight: 600 }
                        : { color: 'var(--ink-soft)' }
                    }
                    aria-current={isActive ? 'location' : undefined}
                  >
                    <span className="w-6 shrink-0 text-[0.6rem] tabular-nums opacity-45">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="leading-snug">{item.label}</span>
                  </button>
                </li>
              )
            })}
          </ol>
        )}
      </nav>
    </Sheet>
  )
}
