import { create } from 'zustand'
import {
  deleteAnnotation,
  deleteBookmark,
  listAnnotations,
  listBookmarks,
  putAnnotation,
  putBookmark,
} from '../lib/db'
import type {
  Annotation,
  BookLocation,
  Bookmark,
  HighlightColor,
} from '../types'

interface AnnotationsState {
  bookId: string | null
  annotations: Annotation[]
  bookmarks: Bookmark[]
  load: (bookId: string) => Promise<void>
  clear: () => void
  addAnnotation: (input: {
    bookId: string
    section: number
    quote: string
    prefix: string
    suffix: string
    color: HighlightColor
    note?: string
  }) => Promise<Annotation>
  updateAnnotation: (
    id: string,
    patch: Partial<Pick<Annotation, 'color' | 'note'>>,
  ) => Promise<void>
  removeAnnotation: (id: string) => Promise<void>
  toggleBookmark: (
    bookId: string,
    location: BookLocation,
    label: string,
  ) => Promise<boolean>
  removeBookmark: (id: string) => Promise<void>
}

function sameLocation(a: BookLocation, b: BookLocation): boolean {
  if (a.type !== b.type) return false
  if (a.type === 'pdf' && b.type === 'pdf') return a.page === b.page
  if (a.type === 'epub' && b.type === 'epub') {
    return a.section === b.section && Math.abs(a.ratio - b.ratio) < 0.06
  }
  return false
}

export const useAnnotations = create<AnnotationsState>((set, get) => ({
  bookId: null,
  annotations: [],
  bookmarks: [],

  load: async (bookId) => {
    const [annotations, bookmarks] = await Promise.all([
      listAnnotations(bookId),
      listBookmarks(bookId),
    ])
    set({ bookId, annotations, bookmarks })
  },

  clear: () => set({ bookId: null, annotations: [], bookmarks: [] }),

  addAnnotation: async (input) => {
    const annotation: Annotation = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      ...input,
    }
    await putAnnotation(annotation)
    set((state) => ({
      annotations: [...state.annotations, annotation],
    }))
    return annotation
  },

  updateAnnotation: async (id, patch) => {
    const existing = get().annotations.find((item) => item.id === id)
    if (!existing) return
    const updated: Annotation = { ...existing, ...patch }
    await putAnnotation(updated)
    set((state) => ({
      annotations: state.annotations.map((item) =>
        item.id === id ? updated : item,
      ),
    }))
  },

  removeAnnotation: async (id) => {
    await deleteAnnotation(id)
    set((state) => ({
      annotations: state.annotations.filter((item) => item.id !== id),
    }))
  },

  toggleBookmark: async (bookId, location, label) => {
    const existing = get().bookmarks.find(
      (b) => b.bookId === bookId && sameLocation(b.location, location),
    )
    if (existing) {
      await deleteBookmark(existing.id)
      set((state) => ({
        bookmarks: state.bookmarks.filter((b) => b.id !== existing.id),
      }))
      return false
    }
    const bookmark: Bookmark = {
      id: crypto.randomUUID(),
      bookId,
      location,
      label,
      createdAt: Date.now(),
    }
    await putBookmark(bookmark)
    set((state) => ({
      bookmarks: [bookmark, ...state.bookmarks],
    }))
    return true
  },

  removeBookmark: async (id) => {
    await deleteBookmark(id)
    set((state) => ({
      bookmarks: state.bookmarks.filter((b) => b.id !== id),
    }))
  },
}))
