import { useEffect, useId, useState } from 'react'
import { Search, X } from 'lucide-react'
import { Sheet } from './Sheet'

export interface SearchHit {
  id: string
  label: string
  snippet: string
  section?: number
  page?: number
  quote?: string
}

interface SearchSheetProps {
  open: boolean
  onClose: () => void
  onSearch: (query: string) => Promise<SearchHit[]> | SearchHit[]
  onSelectHit: (hit: SearchHit) => void
}

export function SearchSheet({
  open,
  onClose,
  onSearch,
  onSelectHit,
}: SearchSheetProps) {
  const titleId = useId()
  const [query, setQuery] = useState('')
  const [hits, setHits] = useState<SearchHit[]>([])
  const [searching, setSearching] = useState(false)

  useEffect(() => {
    const trimmed = query.trim()
    if (trimmed.length < 2) return
    let cancelled = false
    const timer = window.setTimeout(() => {
      setSearching(true)
      void Promise.resolve(onSearch(trimmed)).then((results) => {
        if (!cancelled) {
          setHits(results)
          setSearching(false)
        }
      })
    }, 180)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [query, onSearch])

  const handleQueryChange = (value: string) => {
    setQuery(value)
    if (value.trim().length < 2) {
      setHits([])
      setSearching(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} side="right" labelledBy={titleId}>
      <header
        className="flex items-center justify-between border-b px-5 py-4"
        style={{
          borderColor: 'color-mix(in srgb, var(--ink) 10%, transparent)',
        }}
      >
        <h2 id={titleId} className="font-reading text-lg leading-none">
          Search book
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="chrome-btn"
          aria-label="Close search"
        >
          <X size={17} />
        </button>
      </header>

      <div className="px-5 pt-4">
        <label
          className="flex items-center gap-2 rounded-xl border px-3 py-2"
          style={{
            borderColor: 'color-mix(in srgb, var(--ink) 14%, transparent)',
            background: 'color-mix(in srgb, var(--ink) 4%, transparent)',
          }}
        >
          <Search size={15} style={{ color: 'var(--ink-soft)' }} />
          <input
            type="search"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Find a word or phrase…"
            autoFocus
            className="w-full bg-transparent text-sm outline-none"
            style={{ color: 'var(--ink)' }}
          />
        </label>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        {query.trim().length < 2 ? (
          <p
            className="py-10 text-center text-sm"
            style={{ color: 'var(--ink-soft)' }}
          >
            Type at least 2 characters to search inside this book.
          </p>
        ) : searching ? (
          <p
            className="py-10 text-center text-sm"
            style={{ color: 'var(--ink-soft)' }}
          >
            Searching…
          </p>
        ) : hits.length === 0 ? (
          <p
            className="py-10 text-center text-sm"
            style={{ color: 'var(--ink-soft)' }}
          >
            No passages matched “{query.trim()}”.
          </p>
        ) : (
          <ul className="space-y-2">
            {hits.map((hit) => (
              <li key={hit.id}>
                <button
                  type="button"
                  onClick={() => {
                    onSelectHit(hit)
                    onClose()
                  }}
                  className="w-full rounded-xl border p-3 text-left transition-colors hover:opacity-85"
                  style={{
                    borderColor:
                      'color-mix(in srgb, var(--ink) 12%, transparent)',
                    background:
                      'color-mix(in srgb, var(--ink) 3%, transparent)',
                  }}
                >
                  <div
                    className="mb-1 text-[0.65rem] uppercase tracking-[0.12em]"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    {hit.label}
                  </div>
                  <p className="font-reading text-[0.86rem] leading-snug">
                    {hit.snippet}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
