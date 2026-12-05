import { useEffect, useRef, useState } from 'react'
import { BookOpen, HelpCircle, Loader2, RefreshCw, Trash2 } from 'lucide-react'
import { usePaperTheme } from '../hooks/usePaperTheme'
import { useLibrary } from '../store/library'
import { usePwa } from '../store/pwa'
import { useToasts } from '../store/toast'
import type { BookMeta } from '../types'
import { OnboardingDialog } from './OnboardingDialog'
import { PaperLayers } from './PaperLayers'
import { UploadDropzone } from './UploadDropzone'

export function Library({ onOpen }: { onOpen: (id: string) => void }) {
  const books = useLibrary((state) => state.books)
  const loaded = useLibrary((state) => state.loaded)
  const load = useLibrary((state) => state.load)
  const add = useLibrary((state) => state.add)
  const remove = useLibrary((state) => state.remove)
  const importing = useLibrary((state) => state.importing)
  const pushToast = useToasts((state) => state.push)
  const pwaChecking = usePwa((state) => state.checking)
  const pwaInstalling = usePwa((state) => state.installing)
  const pwaProgress = usePwa((state) => state.installProgress)
  const pwaStatus = usePwa((state) => state.statusMessage)
  const pwaNeedRefresh = usePwa((state) => state.needRefresh)
  const checkForUpdates = usePwa((state) => state.checkForUpdates)
  const { style } = usePaperTheme()
  const [confirming, setConfirming] = useState<BookMeta | null>(null)
  const [guideOpen, setGuideOpen] = useState(false)
  const [loadingSample, setLoadingSample] = useState(false)

  const handleOpenSample = async () => {
    if (loadingSample) return
    setLoadingSample(true)
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}samples/the-quiet-cartographer.epub`,
      )
      if (!response.ok) throw new Error('Could not load sample book.')
      const blob = await response.blob()
      const file = new File([blob], 'the-quiet-cartographer.epub', {
        type: 'application/epub+zip',
      })
      const added = await add(file)
      onOpen(added.id)
    } catch {
      pushToast('Could not load the sample book.')
    } finally {
      setLoadingSample(false)
    }
  }

  useEffect(() => {
    void load()
  }, [load])

  return (
    <div className="library-root" style={style}>
      <PaperLayers />

      <main className="library-scroll">
        <div className="mx-auto w-full max-w-5xl px-5 pb-28 pt-[max(2.25rem,env(safe-area-inset-top))] sm:px-8 sm:pt-14">
          <header className="mb-9 sm:mb-12">
            <div className="flex items-end justify-between gap-6">
              <div>
                <h1 className="font-reading text-[2.5rem] leading-none tracking-[-0.03em] sm:text-[3.1rem]">
                  Papink
                </h1>
                <p
                  className="mt-2 text-[0.8rem] tracking-[0.01em]"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  A quiet place for books.
                </p>
              </div>
              <div className="flex items-center gap-3 pb-1">
                <p
                  className="hidden text-right text-[0.62rem] uppercase tracking-[0.2em] sm:block"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  {books.length > 0
                    ? `${books.length} ${books.length === 1 ? 'book' : 'books'}`
                    : 'No books yet'}
                </p>
                <button
                  type="button"
                  onClick={() => void checkForUpdates()}
                  disabled={pwaChecking || pwaInstalling}
                  className="chrome-btn"
                  aria-label="Check for updates"
                  title="Check for updates"
                >
                  <RefreshCw
                    size={15}
                    className={
                      pwaChecking || pwaInstalling ? 'animate-spin' : undefined
                    }
                  />
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="chrome-btn"
                  aria-label="Reading guide"
                  title="Reading guide"
                >
                  <HelpCircle size={16} />
                </button>
              </div>
            </div>
            <div
              className="mt-7 h-px w-full"
              style={{
                background: 'color-mix(in srgb, var(--ink) 12%, transparent)',
              }}
            />
            {pwaChecking || pwaInstalling || pwaStatus ? (
              <div className="mt-3 flex flex-col gap-1.5">
                <div
                  className="flex items-center justify-between text-xs tabular-nums"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  <span>
                    {pwaStatus ??
                      (pwaNeedRefresh
                        ? 'Update ready to install.'
                        : 'Checking…')}
                  </span>
                  {pwaChecking || pwaInstalling ? (
                    <span>{Math.round(pwaProgress * 100)}%</span>
                  ) : null}
                </div>
                {pwaChecking || pwaInstalling ? (
                  <div
                    className="h-1.5 w-full overflow-hidden rounded-full"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(pwaProgress * 100)}
                    style={{
                      background:
                        'color-mix(in srgb, var(--ink) 12%, transparent)',
                    }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${Math.round(pwaProgress * 100)}%`,
                        background: 'var(--ink)',
                      }}
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
          </header>

          <UploadDropzone />

          {!loaded ? (
            <div className="flex items-center justify-center py-24">
              <Loader2
                className="spin"
                size={20}
                aria-label="Loading library"
              />
            </div>
          ) : books.length === 0 ? (
            <div className="mx-auto mt-14 max-w-md text-center">
              <p className="font-reading text-xl leading-snug">
                Your shelf is waiting.
              </p>
              <p
                className="mt-2 text-sm leading-relaxed"
                style={{ color: 'var(--ink-soft)' }}
              >
                Add an EPUB or PDF above. Papink keeps the file, your place, and
                every setting on this device.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void handleOpenSample()}
                  disabled={loadingSample}
                  className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-medium transition-opacity hover:opacity-90 disabled:opacity-60"
                  style={{
                    background: 'var(--ink)',
                    color: 'var(--paper)',
                  }}
                >
                  <BookOpen size={14} />
                  {loadingSample ? 'Opening sample…' : 'Try a sample book'}
                </button>
                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-medium transition-opacity hover:opacity-80"
                  style={{
                    borderColor:
                      'color-mix(in srgb, var(--ink) 18%, transparent)',
                    color: 'var(--ink)',
                  }}
                >
                  <HelpCircle size={14} />
                  Quick guide
                </button>
              </div>
              <p
                className="mt-6 text-[0.68rem] tracking-[0.06em]"
                style={{ color: 'var(--ink-soft)' }}
              >
                Offline PWA · Front-lit e-ink · Highlights &amp; Markdown export
              </p>
            </div>
          ) : (
            <section
              aria-label="Your books"
              className="mt-10 grid grid-cols-2 gap-x-5 gap-y-9 sm:mt-12 sm:grid-cols-3 sm:gap-x-6 md:grid-cols-4 lg:grid-cols-5"
            >
              {books.map((book) => (
                <BookCard
                  key={book.id}
                  book={book}
                  onOpen={() => onOpen(book.id)}
                  onRemove={() => setConfirming(book)}
                />
              ))}
            </section>
          )}
        </div>
      </main>

      <div className="paper-grain" aria-hidden="true" />

      {importing ? <ImportingOverlay name={importing} /> : null}

      <OnboardingDialog open={guideOpen} onClose={() => setGuideOpen(false)} />

      <ConfirmDialog
        book={confirming}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          if (confirming) void remove(confirming.id)
          setConfirming(null)
        }}
      />
    </div>
  )
}

function BookCard({
  book,
  onOpen,
  onRemove,
}: {
  book: BookMeta
  onOpen: () => void
  onRemove: () => void
}) {
  const percent = Math.round((book.percent ?? 0) * 100)

  return (
    <article className="book-card group relative">
      <button
        type="button"
        onClick={onOpen}
        className="block w-full text-left"
        aria-label={`Open ${book.title}`}
      >
        <div className="book-cover">
          {book.cover ? (
            <img
              src={book.cover}
              alt=""
              className="h-full w-full object-cover"
              draggable={false}
            />
          ) : (
            <FallbackCover book={book} />
          )}
        </div>
        <div className="mt-3">
          <h3 className="line-clamp-2 font-reading text-[0.95rem] leading-[1.3] tracking-[-0.005em]">
            {book.title}
          </h3>
          {book.author ? (
            <p
              className="mt-1 truncate text-[0.72rem]"
              style={{ color: 'var(--ink-soft)' }}
            >
              {book.author}
            </p>
          ) : null}
          <div className="mt-2 flex items-center gap-2">
            <span
              className="text-[0.58rem] uppercase tracking-[0.16em]"
              style={{ color: 'var(--ink-soft)' }}
            >
              {book.format}
            </span>
            {percent > 0 ? (
              <>
                <span
                  className="h-[2px] flex-1 overflow-hidden rounded-full"
                  style={{
                    background:
                      'color-mix(in srgb, var(--ink) 10%, transparent)',
                  }}
                >
                  <span
                    className="block h-full rounded-full"
                    style={{
                      width: `${percent}%`,
                      background:
                        'color-mix(in srgb, var(--ink) 38%, transparent)',
                    }}
                  />
                </span>
                <span
                  className="text-[0.58rem] tabular-nums"
                  style={{ color: 'var(--ink-soft)' }}
                >
                  {percent}%
                </span>
              </>
            ) : null}
          </div>
        </div>
      </button>

      <button
        type="button"
        onClick={onRemove}
        className="absolute right-1.5 top-1.5 z-10 grid h-7 w-7 place-items-center rounded-full opacity-100 transition-opacity focus-visible:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
        style={{
          background: 'color-mix(in srgb, var(--paper) 82%, transparent)',
          color: 'var(--ink)',
          backdropFilter: 'blur(6px)',
        }}
        aria-label={`Remove ${book.title}`}
      >
        <Trash2 size={13} />
      </button>
    </article>
  )
}

function FallbackCover({ book }: { book: BookMeta }) {
  return (
    <div className="cover-fallback">
      <span
        className="text-[0.5rem] uppercase tracking-[0.24em]"
        style={{ color: 'color-mix(in srgb, var(--ink) 48%, transparent)' }}
      >
        Papink
      </span>
      <span className="line-clamp-4 font-reading text-[1.02rem] leading-[1.2] tracking-[-0.01em]">
        {book.title}
      </span>
      <span
        className="mt-2 text-[0.62rem]"
        style={{ color: 'color-mix(in srgb, var(--ink) 52%, transparent)' }}
      >
        {book.author ?? book.format.toUpperCase()}
      </span>
    </div>
  )
}

function ImportingOverlay({ name }: { name: string }) {
  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-6"
      style={{
        background: 'color-mix(in srgb, var(--paper) 45%, transparent)',
        backdropFilter: 'blur(7px)',
      }}
    >
      <div
        className="flex flex-col items-center gap-2.5 rounded-2xl px-7 py-6 text-center"
        style={{
          background: 'var(--paper)',
          border: '1px solid color-mix(in srgb, var(--ink) 12%, transparent)',
          boxShadow: '0 26px 60px -20px rgba(0,0,0,.4)',
        }}
        role="status"
      >
        <Loader2 className="spin" size={20} aria-hidden="true" />
        <p className="text-sm font-medium">Preparing your book</p>
        <p
          className="max-w-[16rem] truncate text-xs"
          style={{ color: 'var(--ink-soft)' }}
        >
          {name}
        </p>
      </div>
    </div>
  )
}

function ConfirmDialog({
  book,
  onCancel,
  onConfirm,
}: {
  book: BookMeta | null
  onCancel: () => void
  onConfirm: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    if (book && !dialog.open) dialog.showModal()
    else if (!book && dialog.open) dialog.close()
  }, [book])

  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    const handleClose = () => onCancel()
    dialog.addEventListener('close', handleClose)
    return () => dialog.removeEventListener('close', handleClose)
  }, [onCancel])

  return (
    <dialog
      ref={ref}
      className="confirm-dialog"
      aria-labelledby="confirm-title"
    >
      <div className="confirm-panel">
        <h2 id="confirm-title" className="font-reading text-lg leading-snug">
          Remove this book?
        </h2>
        <p
          className="mt-2 text-sm leading-relaxed"
          style={{ color: 'var(--ink-soft)' }}
        >
          “{book?.title}” will be deleted from this device, along with your place
          in it.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3 py-1.5 text-sm"
            style={{ color: 'var(--ink-soft)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg px-3 py-1.5 text-sm font-medium"
            style={{ background: '#5c2620', color: '#f8e7e2' }}
          >
            Remove
          </button>
        </div>
      </div>
    </dialog>
  )
}
