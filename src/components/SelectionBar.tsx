import { useState } from 'react'
import { BookA, Copy, MessageSquarePlus, Trash2, X } from 'lucide-react'
import { usePaperTheme } from '../hooks/usePaperTheme'
import type { Annotation, HighlightColor } from '../types'

const COLORS: { id: HighlightColor; label: string; swatch: string }[] = [
  { id: 'amber', label: 'Amber highlight', swatch: 'rgba(217, 169, 64, 0.72)' },
  { id: 'sage', label: 'Sage highlight', swatch: 'rgba(110, 152, 114, 0.72)' },
  { id: 'rose', label: 'Rose highlight', swatch: 'rgba(194, 108, 108, 0.72)' },
  { id: 'ink', label: 'Ink underline', swatch: 'var(--ink)' },
]

export type SelectionTarget =
  | {
      kind: 'new'
      section: number
      quote: string
      prefix: string
      suffix: string
      rect: DOMRect
    }
  | {
      kind: 'existing'
      annotation: Annotation
      rect: DOMRect
    }

interface SelectionBarProps {
  target: SelectionTarget
  onHighlight: (color: HighlightColor, note?: string) => void
  onUpdate: (id: string, patch: { color?: HighlightColor; note?: string }) => void
  onDelete: (id: string) => void
  onCopy: (text: string) => void
  onDefine?: (word: string) => void
  onClose: () => void
}

export function SelectionBar({
  target,
  onHighlight,
  onUpdate,
  onDelete,
  onCopy,
  onDefine,
  onClose,
}: SelectionBarProps) {
  const { style } = usePaperTheme()
  const initialNote =
    target.kind === 'existing' ? (target.annotation.note ?? '') : ''
  const [editingNote, setEditingNote] = useState(false)
  const [noteText, setNoteText] = useState(initialNote)

  const left = Math.min(
    window.innerWidth - 140,
    Math.max(140, target.rect.left + target.rect.width / 2),
  )
  const top = Math.max(72, target.rect.top - 10)
  const quote =
    target.kind === 'new' ? target.quote : target.annotation.quote

  const saveNote = () => {
    const trimmed = noteText.trim()
    if (target.kind === 'new') {
      onHighlight('amber', trimmed || undefined)
    } else {
      onUpdate(target.annotation.id, { note: trimmed || undefined })
    }
    setEditingNote(false)
    onClose()
  }

  return (
    <div
      className="selection-bar"
      style={{ ...style, left: `${left}px`, top: `${top}px` }}
      role="toolbar"
      aria-label="Text selection actions"
      onPointerDown={(e) => e.stopPropagation()}
    >
      {editingNote ? (
        <div className="flex items-center gap-1.5 px-1.5 py-0.5">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') saveNote()
              if (e.key === 'Escape') onClose()
            }}
            placeholder="Margin note…"
            autoFocus
            className="w-44 bg-transparent text-xs outline-none"
            style={{ color: 'var(--ink)' }}
          />
          <button
            type="button"
            onClick={saveNote}
            className="rounded-full px-2.5 py-1 text-[0.7rem] font-medium"
            style={{
              background: 'var(--ink)',
              color: 'var(--paper)',
            }}
          >
            Save
          </button>
          <button
            type="button"
            onClick={onClose}
            className="p-1 opacity-70 hover:opacity-100"
            aria-label="Cancel note"
          >
            <X size={13} />
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-1.5 px-1">
            {COLORS.map((c) => {
              const active =
                target.kind === 'existing' &&
                target.annotation.color === c.id
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-label={c.label}
                  onClick={() => {
                    if (target.kind === 'new') {
                      onHighlight(c.id)
                      onClose()
                    } else {
                      onUpdate(target.annotation.id, { color: c.id })
                      onClose()
                    }
                  }}
                  className="h-5 w-5 rounded-full transition-transform hover:scale-110"
                  style={{
                    background: c.id === 'ink' ? 'transparent' : c.swatch,
                    border:
                      c.id === 'ink'
                        ? '1.5px solid var(--ink)'
                        : active
                          ? '2px solid var(--ink)'
                          : '1px solid color-mix(in srgb, var(--ink) 22%, transparent)',
                    textDecoration: c.id === 'ink' ? 'underline' : undefined,
                  }}
                >
                  {c.id === 'ink' ? (
                    <span className="text-[0.62rem] font-semibold leading-none">
                      A
                    </span>
                  ) : null}
                </button>
              )
            })}
          </div>

          <span
            className="h-4 w-px"
            style={{
              background: 'color-mix(in srgb, var(--ink) 14%, transparent)',
            }}
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={() => setEditingNote(true)}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[0.72rem] hover:opacity-75"
            aria-label={
              target.kind === 'existing' && target.annotation.note
                ? 'Edit note'
                : 'Add note'
            }
          >
            <MessageSquarePlus size={13} />
            <span>Note</span>
          </button>

          {onDefine && quote.trim().split(/\s+/).length <= 3 ? (
            <button
              type="button"
              onClick={() => {
                onDefine(quote.trim())
                onClose()
              }}
              className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[0.72rem] hover:opacity-75"
              aria-label="Define word"
            >
              <BookA size={13} />
              <span>Define</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => {
              onCopy(quote)
              onClose()
            }}
            className="rounded-full p-1.5 hover:opacity-75"
            aria-label="Copy quote"
          >
            <Copy size={13} />
          </button>

          {target.kind === 'existing' ? (
            <button
              type="button"
              onClick={() => {
                onDelete(target.annotation.id)
                onClose()
              }}
              className="rounded-full p-1.5 hover:opacity-75"
              aria-label="Remove highlight"
            >
              <Trash2 size={13} />
            </button>
          ) : null}
        </>
      )}
    </div>
  )
}
