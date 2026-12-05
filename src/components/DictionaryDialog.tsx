import { useEffect, useId, useRef, useState } from 'react'
import { BookA, Download, Search, Trash2, X } from 'lucide-react'
import { usePaperTheme } from '../hooks/usePaperTheme'
import { useDictionary } from '../store/dictionary'
import type { DictLookupResult } from '../types'

interface DictionaryDialogProps {
  open: boolean
  initialWord?: string
  onClose: () => void
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function DictionaryDialog({
  open,
  initialWord = '',
  onClose,
}: DictionaryDialogProps) {
  if (!open) return null
  return (
    <DictionaryDialogContent
      key={initialWord}
      initialWord={initialWord}
      onClose={onClose}
    />
  )
}

function DictionaryDialogContent({
  initialWord,
  onClose,
}: {
  initialWord: string
  onClose: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const { style } = usePaperTheme()
  const [query, setQuery] = useState(initialWord)
  const [result, setResult] = useState<DictLookupResult | null>(null)
  const [searched, setSearched] = useState(false)

  const status = useDictionary((s) => s.status)
  const progress = useDictionary((s) => s.progress)
  const downloadedBytes = useDictionary((s) => s.downloadedBytes)
  const totalBytes = useDictionary((s) => s.totalBytes)
  const totalEntries = useDictionary((s) => s.totalEntries)
  const error = useDictionary((s) => s.error)
  const init = useDictionary((s) => s.init)
  const download = useDictionary((s) => s.download)
  const remove = useDictionary((s) => s.remove)
  const lookup = useDictionary((s) => s.lookup)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (!dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    if (status !== 'ready') return
    const trimmed = query.trim()
    if (!trimmed) return
    let cancelled = false
    void lookup(trimmed).then((found) => {
      if (!cancelled) {
        setResult(found)
        setSearched(true)
      }
    })
    return () => {
      cancelled = true
    }
  }, [status, query, lookup])

  const handleQueryChange = (value: string) => {
    setQuery(value)
    if (!value.trim()) {
      setResult(null)
      setSearched(false)
    }
  }

  const pct = Math.round(progress * 100)

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      style={style}
      onClose={onClose}
      onClick={(event) => {
        if (event.target === ref.current) onClose()
      }}
      className="sheet-dialog"
    >
      <div className="flex h-full items-center justify-center p-4">
        <div
          className="flex max-h-[82dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border shadow-2xl"
          style={{
            background: 'var(--paper)',
            color: 'var(--ink)',
            borderColor: 'color-mix(in srgb, var(--ink) 14%, transparent)',
          }}
        >
          <header
            className="flex items-center justify-between border-b px-5 py-4"
            style={{
              borderColor: 'color-mix(in srgb, var(--ink) 10%, transparent)',
            }}
          >
            <div className="flex items-center gap-2.5">
              <BookA size={18} />
              <div>
                <h2 id={titleId} className="font-reading text-lg leading-none">
                  Dictionary
                </h2>
                <p
                  className="mt-1 text-[0.65rem] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  {status === 'ready'
                    ? `${totalEntries.toLocaleString()} words · Offline`
                    : 'Open English Wordnet 2025+'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {status === 'ready' ? (
                <button
                  type="button"
                  onClick={() => void remove()}
                  className="chrome-btn"
                  aria-label="Remove offline dictionary"
                  title="Remove offline dictionary"
                >
                  <Trash2 size={15} />
                </button>
              ) : null}
              <button
                type="button"
                onClick={onClose}
                className="chrome-btn"
                aria-label="Close dictionary"
              >
                <X size={16} />
              </button>
            </div>
          </header>

          {status === 'ready' ? (
            <>
              <div className="px-5 pt-4">
                <label
                  className="flex items-center gap-2 rounded-xl border px-3 py-2"
                  style={{
                    borderColor:
                      'color-mix(in srgb, var(--ink) 14%, transparent)',
                    background:
                      'color-mix(in srgb, var(--ink) 4%, transparent)',
                  }}
                >
                  <Search size={15} style={{ color: 'var(--ink-soft)' }} />
                  <input
                    type="search"
                    value={query}
                    onChange={(e) => handleQueryChange(e.target.value)}
                    placeholder="Look up any English word…"
                    autoFocus
                    className="w-full bg-transparent text-sm outline-none"
                    style={{ color: 'var(--ink)' }}
                  />
                </label>
              </div>

              <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
                {!query.trim() ? (
                  <p
                    className="py-10 text-center text-sm"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    Type a word or select text in a book to look it up offline.
                  </p>
                ) : !searched ? (
                  <p
                    className="py-10 text-center text-sm"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    Looking up…
                  </p>
                ) : !result ? (
                  <p
                    className="py-10 text-center text-sm"
                    style={{ color: 'var(--ink-soft)' }}
                  >
                    No entry found for “{query.trim()}”.
                  </p>
                ) : (
                  <div>
                    <div className="flex flex-wrap items-baseline gap-2.5">
                      <h3 className="font-reading text-2xl font-medium">
                        {result.entry.w ?? result.word}
                      </h3>
                      {result.entry.p ? (
                        <span
                          className="font-mono text-xs"
                          style={{ color: 'var(--ink-soft)' }}
                        >
                          /{result.entry.p}/
                        </span>
                      ) : null}
                    </div>

                    <div className="mt-4 space-y-5">
                      {result.entry.m.map((meaning, mIdx) => (
                        <section key={`${meaning.pos}-${mIdx}`}>
                          <div
                            className="mb-2 text-[0.68rem] font-semibold uppercase tracking-[0.16em]"
                            style={{ color: 'var(--ink-soft)' }}
                          >
                            {meaning.pos}
                          </div>
                          <ol className="space-y-3">
                            {meaning.defs.map((def, dIdx) => (
                              <li key={dIdx} className="text-sm leading-relaxed">
                                <span
                                  className="mr-1.5 text-xs tabular-nums"
                                  style={{ color: 'var(--ink-soft)' }}
                                >
                                  {dIdx + 1}.
                                </span>
                                <span className="font-reading">{def.d}</span>
                                {def.ex && def.ex.length > 0 ? (
                                  <p
                                    className="mt-1 pl-4 font-reading text-[0.84rem] italic"
                                    style={{ color: 'var(--ink-soft)' }}
                                  >
                                    “{def.ex[0]}”
                                  </p>
                                ) : null}
                                {def.syn && def.syn.length > 0 ? (
                                  <div className="mt-1.5 flex flex-wrap gap-1.5 pl-4">
                                    {def.syn.map((syn) => (
                                      <button
                                        key={syn}
                                        type="button"
                                        onClick={() => setQuery(syn)}
                                        className="rounded-full border px-2 py-0.5 text-[0.7rem] transition-opacity hover:opacity-75"
                                        style={{
                                          borderColor:
                                            'color-mix(in srgb, var(--ink) 14%, transparent)',
                                          color: 'var(--ink-soft)',
                                        }}
                                      >
                                        {syn}
                                      </button>
                                    ))}
                                  </div>
                                ) : null}
                              </li>
                            ))}
                          </ol>
                        </section>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="px-6 py-7 text-center">
              <p className="font-reading text-lg">
                Download the Offline Dictionary
              </p>
              <p
                className="mx-auto mt-2 max-w-sm text-xs leading-relaxed"
                style={{ color: 'var(--ink-soft)' }}
              >
                152,000+ modern English words, definitions, examples, and
                synonyms stored locally on your device (~8.2 MB). Works 100%
                offline once downloaded.
              </p>

              {status === 'downloading' ? (
                <div className="mx-auto mt-6 max-w-xs">
                  <div className="mb-1.5 flex items-center justify-between text-xs tabular-nums">
                    <span>Downloading…</span>
                    <span>
                      {pct}%
                      {totalBytes > 0
                        ? ` · ${formatMb(downloadedBytes)} / ${formatMb(totalBytes)}`
                        : ''}
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={pct}
                    style={{
                      background:
                        'color-mix(in srgb, var(--ink) 12%, transparent)',
                    }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${pct}%`,
                        background: 'var(--ink)',
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-6">
                  {error ? (
                    <p className="mb-3 text-xs text-red-600">{error}</p>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => void download()}
                    className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-medium transition-opacity hover:opacity-90"
                    style={{
                      background: 'var(--ink)',
                      color: 'var(--paper)',
                    }}
                  >
                    <Download size={14} />
                    Download for offline use
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </dialog>
  )
}
