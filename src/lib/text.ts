import type { Annotation, BookMeta, Bookmark } from '../types'

const DEFAULT_WPM = 230

export function stripHtml(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function countWords(text: string): number {
  const trimmed = text.trim()
  if (!trimmed) return 0
  return trimmed.split(/\s+/).length
}

export function formatMinutesLeft(
  wordsRemaining: number,
  wpm = DEFAULT_WPM,
): string {
  if (wordsRemaining <= 0) return '< 1 min left'
  const minutes = Math.round(wordsRemaining / wpm)
  if (minutes < 1) return '< 1 min left'
  if (minutes < 60) return `${minutes} min left`
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return mins > 0 ? `${hours}h ${mins}m left` : `${hours}h left`
}

interface TextSegment {
  node: Text
  start: number
  end: number
}

function collectTextSegments(
  root: Node,
  skipSelector?: string,
): { fullText: string; segments: TextSegment[] } {
  const segments: TextSegment[] = []
  let fullText = ''
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement
      if (!parent) return NodeFilter.FILTER_REJECT
      if (skipSelector && parent.closest(skipSelector)) {
        return NodeFilter.FILTER_REJECT
      }
      return node.nodeValue ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
    },
  })

  let current = walker.nextNode()
  while (current) {
    const textNode = current as Text
    const value = textNode.nodeValue ?? ''
    const start = fullText.length
    fullText += value
    segments.push({ node: textNode, start, end: fullText.length })
    current = walker.nextNode()
  }

  return { fullText, segments }
}

/**
 * Extracts a quote and surrounding context from a DOM Range inside `root`.
 */
export function extractQuoteContext(
  root: Node,
  range: Range,
): { quote: string; prefix: string; suffix: string } | null {
  const quote = range.toString().replace(/\s+/g, ' ').trim()
  if (!quote) return null

  const { fullText, segments } = collectTextSegments(root)
  const startSeg = segments.find((s) => s.node === range.startContainer)
  const endSeg = segments.find((s) => s.node === range.endContainer)

  if (startSeg && endSeg) {
    const startOffset = startSeg.start + range.startOffset
    const endOffset = endSeg.start + range.endOffset
    const rawQuote = fullText.slice(startOffset, endOffset)
    if (rawQuote.trim()) {
      return {
        quote: rawQuote,
        prefix: fullText.slice(Math.max(0, startOffset - 28), startOffset),
        suffix: fullText.slice(endOffset, endOffset + 28),
      }
    }
  }

  const idx = fullText.indexOf(quote)
  if (idx === -1) return { quote, prefix: '', suffix: '' }
  return {
    quote,
    prefix: fullText.slice(Math.max(0, idx - 28), idx),
    suffix: fullText.slice(idx + quote.length, idx + quote.length + 28),
  }
}

function findQuoteSpan(
  fullText: string,
  annotation: Annotation,
): { start: number; end: number } | null {
  const { quote, prefix, suffix } = annotation
  if (!quote) return null

  if (prefix || suffix) {
    const needle = `${prefix}${quote}${suffix}`
    const idx = fullText.indexOf(needle)
    if (idx !== -1) {
      const start = idx + prefix.length
      return { start, end: start + quote.length }
    }
  }

  const fallback = fullText.indexOf(quote)
  if (fallback !== -1) {
    return { start: fallback, end: fallback + quote.length }
  }
  return null
}

/**
 * Wraps matched annotation quotes inside `root` with `<mark>` elements.
 */
export function applyHighlights(
  root: HTMLElement,
  annotations: Annotation[],
): void {
  if (annotations.length === 0) return

  for (const annotation of annotations) {
    const { fullText, segments } = collectTextSegments(root, 'style, script')
    const span = findQuoteSpan(fullText, annotation)
    if (!span) continue

    for (let i = segments.length - 1; i >= 0; i--) {
      const seg = segments[i]
      const overlapStart = Math.max(span.start, seg.start)
      const overlapEnd = Math.min(span.end, seg.end)
      if (overlapStart >= overlapEnd) continue

      const localStart = overlapStart - seg.start
      const localEnd = overlapEnd - seg.start
      const textNode = seg.node
      const parent = textNode.parentNode
      if (!parent) continue

      const target =
        localStart > 0 ? textNode.splitText(localStart) : textNode
      const tailLen = localEnd - localStart
      if (tailLen < target.length) {
        target.splitText(tailLen)
      }

      const mark = document.createElement('mark')
      mark.className = `hl hl-${annotation.color}`
      mark.dataset.hlId = annotation.id
      if (annotation.note) mark.dataset.hasNote = 'true'
      parent.replaceChild(mark, target)
      mark.appendChild(target)
    }
  }
}

function fixationLength(wordLen: number): number {
  if (wordLen <= 1) return 0
  if (wordLen <= 3) return 1
  if (wordLen <= 6) return 2
  if (wordLen <= 9) return 3
  return Math.ceil(wordLen * 0.4)
}

/**
 * Applies subtle leading-letter fixation emphasis for bionic/anchor reading.
 */
export function applyBionic(root: HTMLElement): void {
  const { segments } = collectTextSegments(
    root,
    'style, script, pre, code, kbd, samp, .bionic-fix',
  )

  for (const seg of segments) {
    const text = seg.node.nodeValue ?? ''
    if (!/[A-Za-zÀ-ÖØ-öø-ÿ]{2,}/.test(text)) continue

    const frag = document.createDocumentFragment()
    const tokenRegex = /([A-Za-zÀ-ÖØ-öø-ÿ]+)|([^A-Za-zÀ-ÖØ-öø-ÿ]+)/g
    let match: RegExpExecArray | null
    while ((match = tokenRegex.exec(text)) !== null) {
      const word = match[1]
      if (!word) {
        frag.appendChild(document.createTextNode(match[0]))
        continue
      }
      const fix = fixationLength(word.length)
      if (fix === 0) {
        frag.appendChild(document.createTextNode(word))
        continue
      }
      const b = document.createElement('b')
      b.className = 'bionic-fix'
      b.textContent = word.slice(0, fix)
      frag.appendChild(b)
      if (fix < word.length) {
        frag.appendChild(document.createTextNode(word.slice(fix)))
      }
    }

    seg.node.parentNode?.replaceChild(frag, seg.node)
  }
}

/**
 * Exports a book's highlights, margin notes, and bookmarks as clean Markdown.
 */
export function exportNotesMarkdown(
  book: BookMeta,
  annotations: Annotation[],
  bookmarks: Bookmark[],
  sectionTitles?: Map<number, string>,
): string {
  const lines: string[] = []
  lines.push(`# ${book.title}`)
  if (book.author) lines.push(`*by ${book.author}*`)
  lines.push('')
  lines.push(
    `> Progress: ${Math.round(book.percent * 100)}% · Exported from Papink on ${new Date().toLocaleDateString()}`,
  )
  lines.push('')

  if (bookmarks.length > 0) {
    lines.push('## Bookmarks')
    lines.push('')
    for (const bm of bookmarks) {
      lines.push(`- ${bm.label}`)
    }
    lines.push('')
  }

  if (annotations.length > 0) {
    lines.push('## Highlights & Notes')
    lines.push('')
    let lastSection = -1
    const sorted = [...annotations].sort((a, b) =>
      a.section !== b.section ? a.section - b.section : a.createdAt - b.createdAt,
    )
    for (const item of sorted) {
      if (item.section !== lastSection) {
        lastSection = item.section
        const title =
          sectionTitles?.get(item.section) ?? `Section ${item.section + 1}`
        lines.push(`### ${title}`)
        lines.push('')
      }
      lines.push(`> ${item.quote.trim()}`)
      if (item.note?.trim()) {
        lines.push('')
        lines.push(`**Note:** ${item.note.trim()}`)
      }
      lines.push('')
    }
  }

  return lines.join('\n')
}
