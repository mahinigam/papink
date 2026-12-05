import { openDB, type DBSchema } from 'idb'
import type {
  Annotation,
  BookFile,
  BookMeta,
  Bookmark,
  DictMeta,
  DictRecord,
} from '../types'

interface PapinkDB extends DBSchema {
  books: {
    key: string
    value: BookMeta
    indexes: { 'by-added': number }
  }
  files: {
    key: string
    value: BookFile
  }
  annotations: {
    key: string
    value: Annotation
    indexes: { 'by-book': string }
  }
  bookmarks: {
    key: string
    value: Bookmark
    indexes: { 'by-book': string }
  }
  dict: {
    key: string
    value: DictMeta | Record<string, DictRecord>
  }
}

const dbPromise = openDB<PapinkDB>('papink', 3, {
  upgrade(db, oldVersion) {
    if (oldVersion < 1) {
      const books = db.createObjectStore('books', { keyPath: 'id' })
      books.createIndex('by-added', 'addedAt')
      db.createObjectStore('files', { keyPath: 'id' })
    }
    if (oldVersion < 2) {
      const annotations = db.createObjectStore('annotations', {
        keyPath: 'id',
      })
      annotations.createIndex('by-book', 'bookId')
      const bookmarks = db.createObjectStore('bookmarks', { keyPath: 'id' })
      bookmarks.createIndex('by-book', 'bookId')
    }
    if (oldVersion < 3) {
      db.createObjectStore('dict')
    }
  },
})

export async function listBooks(): Promise<BookMeta[]> {
  const db = await dbPromise
  const books = await db.getAllFromIndex('books', 'by-added')
  return books.sort((a, b) => b.addedAt - a.addedAt)
}

export async function getBook(id: string): Promise<BookMeta | undefined> {
  const db = await dbPromise
  return db.get('books', id)
}

export async function getBookFile(id: string): Promise<BookFile | undefined> {
  const db = await dbPromise
  return db.get('files', id)
}

export async function putBook(meta: BookMeta, blob: Blob): Promise<void> {
  const db = await dbPromise
  const tx = db.transaction(['books', 'files'], 'readwrite')
  await Promise.all([
    tx.objectStore('books').put(meta),
    tx.objectStore('files').put({ id: meta.id, blob }),
  ])
  await tx.done
}

export async function updateBook(meta: BookMeta): Promise<void> {
  const db = await dbPromise
  await db.put('books', meta)
}

export async function deleteBook(id: string): Promise<void> {
  const db = await dbPromise
  const tx = db.transaction(
    ['books', 'files', 'annotations', 'bookmarks'],
    'readwrite',
  )
  const [annotationKeys, bookmarkKeys] = await Promise.all([
    tx.objectStore('annotations').index('by-book').getAllKeys(id),
    tx.objectStore('bookmarks').index('by-book').getAllKeys(id),
  ])
  await Promise.all([
    tx.objectStore('books').delete(id),
    tx.objectStore('files').delete(id),
    ...annotationKeys.map((key) => tx.objectStore('annotations').delete(key)),
    ...bookmarkKeys.map((key) => tx.objectStore('bookmarks').delete(key)),
  ])
  await tx.done
}

export async function listAnnotations(bookId: string): Promise<Annotation[]> {
  const db = await dbPromise
  const items = await db
    .transaction('annotations')
    .objectStore('annotations')
    .index('by-book')
    .getAll(bookId)
  return items.sort((a, b) => a.createdAt - b.createdAt)
}

export async function putAnnotation(annotation: Annotation): Promise<void> {
  const db = await dbPromise
  await db.put('annotations', annotation)
}

export async function deleteAnnotation(id: string): Promise<void> {
  const db = await dbPromise
  await db.delete('annotations', id)
}

export async function listBookmarks(bookId: string): Promise<Bookmark[]> {
  const db = await dbPromise
  const items = await db
    .transaction('bookmarks')
    .objectStore('bookmarks')
    .index('by-book')
    .getAll(bookId)
  return items.sort((a, b) => b.createdAt - a.createdAt)
}

export async function putBookmark(bookmark: Bookmark): Promise<void> {
  const db = await dbPromise
  await db.put('bookmarks', bookmark)
}

export async function deleteBookmark(id: string): Promise<void> {
  const db = await dbPromise
  await db.delete('bookmarks', id)
}

export async function getDictMeta(): Promise<DictMeta | undefined> {
  const db = await dbPromise
  return (await db.get('dict', '__meta__')) as DictMeta | undefined
}

export async function putDictMeta(meta: DictMeta): Promise<void> {
  const db = await dbPromise
  await db.put('dict', meta, '__meta__')
}

export async function putDictShard(
  shard: string,
  data: Record<string, DictRecord>,
): Promise<void> {
  const db = await dbPromise
  await db.put('dict', data, `shard:${shard}`)
}

export async function getDictShard(
  shard: string,
): Promise<Record<string, DictRecord> | undefined> {
  const db = await dbPromise
  return (await db.get('dict', `shard:${shard}`)) as
    | Record<string, DictRecord>
    | undefined
}

export async function clearDict(): Promise<void> {
  const db = await dbPromise
  await db.clear('dict')
}
