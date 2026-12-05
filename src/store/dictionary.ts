import { create } from 'zustand'
import {
  clearDict,
  getDictMeta,
  getDictShard,
  putDictMeta,
  putDictShard,
} from '../lib/db'
import { decompressGzipJson, lookupInShards } from '../lib/dictionary'
import type { DictLookupResult } from '../types'

interface DictionaryManifest {
  version: string
  totalEntries: number
  totalBytes: number
  shards: Array<{
    id: string
    file: string
    bytes: number
    entries: number
  }>
}

export type DictionaryStatus =
  | 'idle'
  | 'checking'
  | 'not-installed'
  | 'downloading'
  | 'ready'
  | 'error'

interface DictionaryState {
  status: DictionaryStatus
  progress: number
  downloadedBytes: number
  totalBytes: number
  totalEntries: number
  version: string | null
  error: string | null
  init: () => Promise<void>
  download: () => Promise<void>
  remove: () => Promise<void>
  lookup: (word: string) => Promise<DictLookupResult | null>
}

export const useDictionary = create<DictionaryState>((set, get) => ({
  status: 'idle',
  progress: 0,
  downloadedBytes: 0,
  totalBytes: 0,
  totalEntries: 0,
  version: null,
  error: null,

  init: async () => {
    const current = get().status
    if (current === 'ready' || current === 'downloading') return
    set({ status: 'checking', error: null })
    try {
      const meta = await getDictMeta()
      if (meta && meta.version === 'oewn-2025+-v2') {
        set({
          status: 'ready',
          progress: 1,
          totalEntries: meta.totalEntries,
          totalBytes: meta.totalBytes,
          downloadedBytes: meta.totalBytes,
          version: meta.version,
        })
      } else {
        set({ status: 'not-installed', progress: 0 })
      }
    } catch {
      set({ status: 'not-installed', progress: 0 })
    }
  },

  download: async () => {
    if (get().status === 'downloading') return
    set({
      status: 'downloading',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      error: null,
    })

    try {
      const baseUrl = `${import.meta.env.BASE_URL}dictionary/`
      const manifestRes = await fetch(`${baseUrl}manifest.json`)
      if (!manifestRes.ok) {
        throw new Error('Could not reach the dictionary manifest.')
      }
      const manifest = (await manifestRes.json()) as DictionaryManifest
      const totalBytes = Math.max(1, manifest.totalBytes)
      set({
        totalBytes,
        totalEntries: manifest.totalEntries,
      })

      let loadedBytes = 0
      const queue = [...manifest.shards]
      const concurrency = 4

      const worker = async () => {
        while (queue.length > 0) {
          const shard = queue.shift()
          if (!shard) return
          const res = await fetch(`${baseUrl}${shard.file}`)
          if (!res.ok) {
            throw new Error(`Failed to download shard ${shard.id}.`)
          }
          const buf = await res.arrayBuffer()
          const parsed = await decompressGzipJson(buf)
          await putDictShard(shard.id, parsed)

          loadedBytes += shard.bytes
          set({
            downloadedBytes: Math.min(totalBytes, loadedBytes),
            progress: Math.min(0.99, loadedBytes / totalBytes),
          })
        }
      }

      await Promise.all(
        Array.from({ length: Math.min(concurrency, queue.length) }, () =>
          worker(),
        ),
      )

      await putDictMeta({
        version: manifest.version,
        totalEntries: manifest.totalEntries,
        totalBytes: manifest.totalBytes,
        downloadedAt: Date.now(),
      })

      set({
        status: 'ready',
        progress: 1,
        downloadedBytes: manifest.totalBytes,
        totalBytes: manifest.totalBytes,
        totalEntries: manifest.totalEntries,
        version: manifest.version,
        error: null,
      })
    } catch (cause) {
      set({
        status: 'error',
        error:
          cause instanceof Error
            ? cause.message
            : 'Dictionary download failed.',
      })
    }
  },

  remove: async () => {
    await clearDict()
    set({
      status: 'not-installed',
      progress: 0,
      downloadedBytes: 0,
      totalBytes: 0,
      totalEntries: 0,
      version: null,
      error: null,
    })
  },

  lookup: async (word) => {
    if (get().status !== 'ready') {
      await get().init()
      if (get().status !== 'ready') return null
    }
    return lookupInShards(word, getDictShard)
  },
}))
