import { useId, useState } from 'react'
import { Bookmark as BookmarkIcon, Download, Trash2, X } from 'lucide-react'
import { exportNotesMarkdown } from '../lib/text'
import { useAnnotations } from '../store/annotations'
import { useToasts } from '../store/toast'
import type { BookLocation, BookMeta } from '../types'
import { Sheet } from './Sheet'

interface NotebookSheetProps {
  open: boolean
  onClose: () => void
  book: BookMeta
  sectionTitles?: Map<number, string>
  onJumpLocation: (location: BookLocation, quote?: string) => void
}

export function NotebookSheet({
  open,
  onClose,
  book,
  sectionTitles,
  onJumpLocation,
}: NotebookSheetProps) {
  const titleId = useId()
  const [tab, setTab] = useState<'highlights' | 'bookmarks'>('highlights')
  const annotations = useAnnotations((state) => state.annotations)
  const bookmarks = useAnnotations((state) => state.bookmarks)
  const removeAnnotation = useAnnotations((state) => state.removeAnnotation)
  const removeBookmark = useAnnotations((state) => state.removeBookmark)
  const push = useToasts((state) => state.push)

  const handleExport = () => {
    const md = exportNotesMarkdown(book, annotations, bookmarks, sectionTitles)
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    const slug = book.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
    a.href = url
    a.download = `${slug || 'papink'}-notes.md`
    a.click()
    URL.revokeObjectURL(url)
    push('Exported notes as Markdown.')
  }

  return (
    <Sheet open={open} onClose={onClose} side="right" labelledBy={titleId}>
      <header
        className="flex items-center justify-between border-b px-5 py-4"
        style={{
          borderColor: 'color-mix(in srgb, var(--ink) 10%, transparent)',
        }}
      >
        <div>
          <h2 id={titleId} className="font-reading text-lg leading-none">
            Notebook
          </h2>
          <p
            className="mt-1 truncate text-[0.68rem]"
            style={{ color: 'var(--ink-soft)' }}
          >
            {book.title}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {annotations.length > 0 || bookmarks.length > 0 ? (
            <button
              type="button"
              onClick={handleExport}
              className="chrome-btn"
              aria-label="Export Markdown"
              title="Export notes as Markdown"
            >
              <Download size={16} />
            </button>
          ) : null}
          <button
            type="button"
            onClick={onClose}
            className="chrome-btn"
            aria-label="Close notebook"
          >
            <X size={17} />
          </button>
        </div>
      </header>

      <div
        className="mx-5 mt-4 grid grid-cols-2 gap-1 rounded-xl p-1"
        style={{
          background: 'color-mix(in srgb, var(--ink) 6%, transparent)',
        }}
      >
        <button
          type="button"
          onClick={() => setTab('highlights')}
          className="rounded-lg px-2 py-1.5 text-[0.75rem] transition-colors"
          style={
            tab === 'highlights'
              ? {
                  background: 'var(--paper)',
                  boxShadow: '0 1px 2px rgba(0,0,0,.12)',
                }
              : { color: 'var(--ink-soft)' }
          }
        >
          Highlights ({annotations.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('bookmarks')}
          className="rounded-lg px-2 py-1.5 text-[0.75rem] transition-colors"
          style={
            tab === 'bookmarks'
              ? {
                  background: 'var(--paper)',
                  boxShadow: '0 1px 2px rgba(0,0,0,.12)',
                }
              : { color: 'var(--ink-soft)' }
          }
        >
          Bookmarks ({bookmarks.length})
        </button>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
        {tab === 'highlights' ? (
          annotations.length === 0 ? (
            <p
              className="py-10 text-center text-sm"
              style={{ color: 'var(--ink-soft)' }}
            >
              Select any passage while reading to highlight or leave a margin
              note.
            </p>
          ) : (
            <ul className="space-y-3">
              {annotations.map((item) => {
                const sectionName =
                  sectionTitles?.get(item.section) ??
                  `Section ${item.section + 1}`
                return (
                  <li
                    key={item.id}
                    className="rounded-xl border p-3"
                    style={{
                      borderColor:
                        'color-mix(in srgb, var(--ink) 12%, transparent)',
                      background:
                        'color-mix(in srgb, var(--ink) 3%, transparent)',
                    }}
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span
                        className="truncate text-[0.65rem] uppercase tracking-[0.12em]"
                        style={{ color: 'var(--ink-soft)' }}
                      >
                        {sectionName}
                      </span>
                      <button
                        type="button"
                        onClick={() => void removeAnnotation(item.id)}
                        className="opacity-60 hover:opacity-100"
                        aria-label="Delete highlight"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => {
                        onJumpLocation(
                          { type: 'epub', section: item.section, ratio: 0 },
                          item.quote,
                        )
                        onClose()
                      }}
                    >
                      <blockquote className="font-reading text-[0.9rem] leading-snug">
                        “{item.quote}”
                      </blockquote>
                      {item.note ? (
                        <p
                          className="mt-2 border-l-2 pl-2.5 text-xs leading-relaxed"
                          style={{
                            borderColor:
                              'color-mix(in srgb, var(--ink) 30%, transparent)',
                            color: 'var(--ink-soft)',
                          }}
                        >
                          {item.note}
                        </p>
                      ) : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          )
        ) : bookmarks.length === 0 ? (
          <p
            className="py-10 text-center text-sm"
            style={{ color: 'var(--ink-soft)' }}
          >
            Tap the ribbon icon in the top bar to mark your place.
          </p>
        ) : (
          <ul className="space-y-2">
            {bookmarks.map((bm) => (
              <li
                key={bm.id}
                className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5"
                style={{
                  borderColor:
                    'color-mix(in srgb, var(--ink) 12%, transparent)',
                }}
              >
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  onClick={() => {
                    onJumpLocation(bm.location)
                    onClose()
                  }}
                >
                  <BookmarkIcon size={14} className="shrink-0 opacity-75" />
                  <div className="min-w-0">
                    <div className="truncate text-sm">{bm.label}</div>
                    <div
                      className="text-[0.65rem]"
                      style={{ color: 'var(--ink-soft)' }}
                    >
                      {new Date(bm.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => void removeBookmark(bm.id)}
                  className="p-1 opacity-60 hover:opacity-100"
                  aria-label="Delete bookmark"
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Sheet>
  )
}
