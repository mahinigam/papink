import type { DictEntry, DictLookupResult, DictRecord } from '../types'

export function shardKeyFor(word: string): string {
  const ch = word[0]?.toLowerCase() ?? ''
  return ch >= 'a' && ch <= 'z' ? ch : '_'
}

export function normalizeQuery(raw: string): string {
  return raw
    .trim()
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
    .replace(/['’]s$/i, '')
    .toLowerCase()
}

/**
 * Generates candidate base forms for inflected English words so lookups for
 * plurals, past tense, comparatives, and participles resolve cleanly.
 */
export function candidateLemmas(raw: string): string[] {
  const base = normalizeQuery(raw)
  if (!base) return []

  const seen = new Set<string>([base])
  const add = (w: string) => {
    if (w.length >= 2) seen.add(w)
  }

  if (base.endsWith('ies') && base.length > 4) {
    add(`${base.slice(0, -3)}y`)
  }
  if (base.endsWith('ves') && base.length > 4) {
    add(`${base.slice(0, -3)}f`)
    add(`${base.slice(0, -3)}fe`)
  }
  if (base.endsWith('es') && base.length > 3) {
    add(base.slice(0, -2))
    add(base.slice(0, -1))
  }
  if (base.endsWith('s') && !base.endsWith('ss') && base.length > 2) {
    add(base.slice(0, -1))
  }

  if (base.endsWith('ied') && base.length > 4) {
    add(`${base.slice(0, -3)}y`)
  }
  if (base.endsWith('ed') && base.length > 3) {
    const stem = base.slice(0, -2)
    add(stem)
    add(`${stem}e`)
    if (stem.length >= 2 && stem.at(-1) === stem.at(-2)) {
      add(stem.slice(0, -1))
    }
  }

  if (base.endsWith('ing') && base.length > 4) {
    const stem = base.slice(0, -3)
    add(stem)
    add(`${stem}e`)
    if (stem.length >= 2 && stem.at(-1) === stem.at(-2)) {
      add(stem.slice(0, -1))
    }
  }

  if (base.endsWith('er') && base.length > 3) {
    const stem = base.slice(0, -2)
    add(stem)
    add(`${stem}e`)
    if (stem.length >= 2 && stem.at(-1) === stem.at(-2)) {
      add(stem.slice(0, -1))
    }
  }

  if (base.endsWith('est') && base.length > 4) {
    const stem = base.slice(0, -3)
    add(stem)
    add(`${stem}e`)
    if (stem.length >= 2 && stem.at(-1) === stem.at(-2)) {
      add(stem.slice(0, -1))
    }
  }

  if (base.endsWith('ily') && base.length > 4) {
    add(`${base.slice(0, -3)}y`)
  }
  if (base.endsWith('ly') && base.length > 3) {
    add(base.slice(0, -2))
  }

  return Array.from(seen)
}

export async function decompressGzipJson(
  buffer: ArrayBuffer,
): Promise<Record<string, DictRecord>> {
  const bytes = new Uint8Array(buffer)
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Blob([buffer])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'))
    const text = await new Response(stream).text()
    return JSON.parse(text) as Record<string, DictRecord>
  }
  const text = new TextDecoder().decode(bytes)
  return JSON.parse(text) as Record<string, DictRecord>
}

function isRedirect(record: DictRecord): record is { to: string } {
  return 'to' in record && typeof record.to === 'string'
}

export async function lookupInShards(
  rawWord: string,
  loadShard: (shard: string) => Promise<Record<string, DictRecord> | undefined>,
): Promise<DictLookupResult | null> {
  const exact = rawWord
    .trim()
    .replace(/^[^A-Za-z0-9]+|[^A-Za-z0-9]+$/g, '')
  const candidates = candidateLemmas(rawWord)
  if (exact && !candidates.includes(exact)) {
    candidates.unshift(exact)
  }
  if (candidates.length === 0) return null

  const shardCache = new Map<string, Record<string, DictRecord> | undefined>()
  const fetchShard = async (key: string) => {
    const sk = shardKeyFor(key)
    if (!shardCache.has(sk)) {
      shardCache.set(sk, await loadShard(sk))
    }
    return shardCache.get(sk)
  }

  for (const candidate of candidates) {
    const shard = await fetchShard(candidate)
    const record = shard?.[candidate]
    if (!record) continue

    if (isRedirect(record)) {
      const targetShard = await fetchShard(record.to)
      const target = targetShard?.[record.to]
      if (target && !isRedirect(target)) {
        return { word: record.to, entry: target as DictEntry }
      }
      continue
    }

    return { word: candidate, entry: record }
  }

  return null
}
