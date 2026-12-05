import { useRef, useState } from 'react'
import { BookPlus } from 'lucide-react'
import { useLibrary } from '../store/library'
import { useToasts } from '../store/toast'

export function UploadDropzone() {
  const [over, setOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const add = useLibrary((state) => state.add)
  const push = useToasts((state) => state.push)

  const ingest = async (files: FileList | null) => {
    const file = files?.[0]
    if (!file) return
    try {
      const book = await add(file)
      push(`Added “${book.title}”`)
    } catch (cause) {
      push(
        cause instanceof Error
          ? cause.message
          : 'That book could not be opened.',
        'error',
      )
    }
  }

  return (
    <div
      className="dropzone relative"
      data-over={over}
      onDragOver={(event) => {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'copy'
        setOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOver(false)
        }
      }}
      onDrop={(event) => {
        event.preventDefault()
        setOver(false)
        void ingest(event.dataTransfer.files)
      }}
    >
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex w-full flex-col items-center gap-1.5 px-6 py-8 text-center sm:py-9"
      >
        <span
          className="mb-1 grid h-11 w-11 place-items-center rounded-full"
          style={{ background: 'color-mix(in srgb, var(--ink) 7%, transparent)' }}
        >
          <BookPlus size={20} aria-hidden="true" />
        </span>
        <span className="text-sm font-medium">Drop a book here</span>
        <span className="text-xs" style={{ color: 'var(--ink-soft)' }}>
          EPUB or PDF · stays on this device
        </span>
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".epub,.pdf,application/epub+zip,application/pdf"
        className="sr-only"
        aria-hidden="true"
        tabIndex={-1}
        onChange={(event) => {
          void ingest(event.currentTarget.files)
          event.currentTarget.value = ''
        }}
      />
    </div>
  )
}
