import { useEffect, useState } from 'react'
import { getBook, getBookFile } from '../lib/db'
import type { BookMeta } from '../types'
import { EpubReader } from './EpubReader'
import { PdfReader } from './PdfReader'
import { ReaderState } from './ReaderState'

export function Reader({
  bookId,
  onClose,
}: {
  bookId: string
  onClose: () => void
}) {
  const [data, setData] = useState<{ meta: BookMeta; blob: Blob } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    void (async () => {
      try {
        const [meta, file] = await Promise.all([
          getBook(bookId),
          getBookFile(bookId),
        ])
        if (cancelled) return
        if (!meta || !file) {
          setError('This book is no longer in your library.')
          return
        }
        setData({ meta, blob: file.blob })
      } catch {
        if (!cancelled) setError('This book could not be opened.')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [bookId])

  if (error) {
    return <ReaderState kind="error" message={error} onClose={onClose} />
  }

  if (!data) {
    return (
      <ReaderState
        kind="loading"
        message="Opening your book…"
        onClose={onClose}
      />
    )
  }

  return data.meta.format === 'epub' ? (
    <EpubReader book={data.meta} blob={data.blob} onClose={onClose} />
  ) : (
    <PdfReader book={data.meta} blob={data.blob} onClose={onClose} />
  )
}
