import { create } from 'zustand'
import { deleteBook, getBook, listBooks, putBook, updateBook } from '../lib/db'
import type { BookLocation, BookMeta } from '../types'

interface LibraryState {
  books: BookMeta[]
  loaded: boolean
  importing: string | null
  load: () => Promise<void>
  add: (file: File) => Promise<BookMeta>
  remove: (id: string) => Promise<void>
  saveLocation: (
    id: string,
    location: BookLocation,
    percent: number,
  ) => Promise<void>
}

export const useLibrary = create<LibraryState>((set, get) => ({
  books: [],
  loaded: false,
  importing: null,

  load: async () => {
    try {
      const books = await listBooks()
      set({ books, loaded: true })
    } catch {
      set({ loaded: true })
    }
  },

  add: async (file) => {
    const ext = file.name.split('.').pop()?.toLowerCase()
    const isPdf = ext === 'pdf' || file.type === 'application/pdf'
    const isEpub = ext === 'epub' || file.type === 'application/epub+zip'
    if (!isPdf && !isEpub) {
      throw new Error('Papink reads EPUB and PDF files.')
    }

    const fallbackTitle = file.name.replace(/\.[^.]+$/, '') || 'Untitled'
    set({ importing: file.name })

    try {
      const buffer = await file.arrayBuffer()
      let meta: BookMeta

      if (isEpub) {
        const { parseEpub } = await import('../lib/epub')
        const parsed = await parseEpub(buffer, { includeSections: false })
        meta = {
          id: crypto.randomUUID(),
          title: parsed.title || fallbackTitle,
          author: parsed.author,
          format: 'epub',
          size: file.size,
          addedAt: Date.now(),
          cover: parsed.cover,
          percent: 0,
        }
      } else {
        const { readPdfMeta } = await import('../lib/pdf')
        const parsed = await readPdfMeta(buffer, fallbackTitle)
        meta = {
          id: crypto.randomUUID(),
          title: parsed.title || fallbackTitle,
          author: parsed.author,
          format: 'pdf',
          size: file.size,
          addedAt: Date.now(),
          cover: parsed.cover,
          percent: 0,
          pageCount: parsed.numPages,
        }
      }

      await putBook(meta, file)
      set((state) => ({ books: [meta, ...state.books] }))
      return meta
    } finally {
      set({ importing: null })
    }
  },

  remove: async (id) => {
    await deleteBook(id)
    set((state) => ({ books: state.books.filter((book) => book.id !== id) }))
  },

  saveLocation: async (id, location, percent) => {
    let current = get().books.find((book) => book.id === id)
    if (!current) current = await getBook(id)
    if (!current) return

    const updated: BookMeta = { ...current, location, percent }
    set((state) => ({
      books: state.books.map((book) => (book.id === id ? updated : book)),
    }))
    await updateBook(updated)
  },
}))
