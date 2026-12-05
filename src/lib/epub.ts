import DOMPurify from 'dompurify'
import JSZip from 'jszip'

export interface EpubSection {
  index: number
  id: string
  html: string
  label?: string
}

export interface TocEntry {
  label: string
  section: number
  anchor?: string
}

export interface ParsedEpub {
  title: string
  author?: string
  language: string
  cover?: string
  sections: EpubSection[]
  toc: TocEntry[]
  revoke: () => void
}

export interface EpubOptions {
  includeSections?: boolean
  onProgress?: (message: string) => void
}

interface ManifestItem {
  id: string
  href: string
  path: string
  mediaType: string
  properties: string
}

const EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
}

function guessMime(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  return EXT_MIME[ext] ?? 'application/octet-stream'
}

function parseMarkup(
  text: string,
  type: DOMParserSupportedType = 'application/xml',
): Document {
  const doc = new DOMParser().parseFromString(text, type)
  if (type === 'application/xml' && doc.querySelector('parsererror')) {
    return new DOMParser().parseFromString(text, 'text/html')
  }
  return doc
}

function elements(root: ParentNode, name: string): Element[] {
  const target = name.toLowerCase()
  return Array.from(root.querySelectorAll('*')).filter(
    (el) => el.localName.toLowerCase() === target,
  )
}

function textOf(root: ParentNode, name: string): string | undefined {
  const el = elements(root, name)[0]
  const text = el?.textContent?.replace(/\s+/g, ' ').trim()
  return text || undefined
}

function dirOf(path: string): string {
  const index = path.lastIndexOf('/')
  return index >= 0 ? path.slice(0, index + 1) : ''
}

function normalizePath(path: string): string {
  const out: string[] = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') out.pop()
    else out.push(part)
  }
  return out.join('/')
}

function resolveHref(baseFile: string, href: string): string {
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(href)) return href
  const clean = href.split(/[?#]/)[0]
  if (!clean) return ''
  return normalizePath(dirOf(baseFile) + clean)
}

function findZipFile(zip: JSZip, path: string): JSZip.JSZipObject | null {
  const candidates = new Set<string>([path])
  try {
    candidates.add(decodeURIComponent(path))
  } catch {
    /* malformed escape — ignore */
  }
  try {
    candidates.add(encodeURI(path))
  } catch {
    /* ignore */
  }
  for (const candidate of candidates) {
    const file = zip.file(candidate)
    if (file) return file
  }
  return null
}

function toBlob(bytes: Uint8Array, type: string): Blob {
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  return new Blob([copy.buffer], { type })
}

function toBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(
      ...Array.from(bytes.subarray(i, i + chunk)),
    )
  }
  return btoa(binary)
}

function isHtmlItem(item: ManifestItem): boolean {
  if (/xhtml|html/.test(item.mediaType)) return true
  return /\.x?html?$/i.test(item.path)
}

async function readText(zip: JSZip, path: string): Promise<string | null> {
  const file = findZipFile(zip, path)
  if (!file) return null
  return file.async('string')
}

async function readCover(
  zip: JSZip,
  opfDoc: Document,
  manifest: Map<string, ManifestItem>,
): Promise<string | undefined> {
  let item: ManifestItem | undefined
  for (const candidate of manifest.values()) {
    if (candidate.properties.split(/\s+/).includes('cover-image')) {
      item = candidate
      break
    }
  }
  if (!item) {
    const meta = elements(opfDoc, 'meta').find(
      (el) => (el.getAttribute('name') ?? '').toLowerCase() === 'cover',
    )
    const id = meta?.getAttribute('content')
    if (id) item = manifest.get(id)
  }
  if (!item) {
    item = [...manifest.values()].find(
      (candidate) =>
        candidate.mediaType.startsWith('image/') &&
        /cover/i.test(`${candidate.id} ${candidate.href}`),
    )
  }
  if (!item) return undefined
  const file = findZipFile(zip, item.path)
  if (!file) return undefined
  const bytes = await file.async('uint8array')
  return `data:${item.mediaType || guessMime(item.path)};base64,${toBase64(bytes)}`
}

async function inlineImages(
  zip: JSZip,
  baseFile: string,
  root: DocumentFragment,
  objectUrls: string[],
): Promise<void> {
  for (const img of Array.from(root.querySelectorAll('img'))) {
    const src = img.getAttribute('src')
    if (!src) {
      img.remove()
      continue
    }
    if (src.startsWith('data:')) continue
    const path = resolveHref(baseFile, src)
    const file = findZipFile(zip, path)
    if (!file) {
      img.remove()
      continue
    }
    const bytes = await file.async('uint8array')
    const url = URL.createObjectURL(toBlob(bytes, guessMime(path)))
    objectUrls.push(url)
    img.setAttribute('src', url)
    img.removeAttribute('srcset')
    img.setAttribute('loading', 'lazy')
    img.setAttribute('decoding', 'async')
    if (!img.hasAttribute('alt')) img.setAttribute('alt', '')
  }

  for (const image of Array.from(root.querySelectorAll('image'))) {
    const href =
      image.getAttribute('href') ??
      image.getAttribute('xlink:href') ??
      image.getAttributeNS('http://www.w3.org/1999/xlink', 'href')
    if (!href || href.startsWith('data:')) continue
    const path = resolveHref(baseFile, href)
    const file = findZipFile(zip, path)
    if (!file) continue
    const bytes = await file.async('uint8array')
    const url = URL.createObjectURL(toBlob(bytes, guessMime(path)))
    objectUrls.push(url)
    image.setAttribute('href', url)
    image.removeAttribute('xlink:href')
  }

  // <source> elements point at files we did not rewrite; the <img> fallback is enough.
  for (const source of Array.from(root.querySelectorAll('source'))) {
    source.remove()
  }
}

function rewriteLinks(
  root: DocumentFragment,
  baseFile: string,
  indexByPath: Map<string, number>,
): void {
  for (const anchor of Array.from(root.querySelectorAll('a[href]'))) {
    const href = anchor.getAttribute('href')
    if (!href) continue

    if (href.startsWith('#')) {
      anchor.setAttribute('href', '#')
      anchor.setAttribute('data-anchor', href.slice(1))
      continue
    }

    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(href)) {
      anchor.setAttribute('target', '_blank')
      anchor.setAttribute('rel', 'noopener noreferrer')
      continue
    }

    const [pathPart, fragment] = href.split('#')
    const target = resolveHref(baseFile, pathPart)
    let index = indexByPath.get(target)
    if (index === undefined) {
      try {
        index = indexByPath.get(decodeURIComponent(target))
      } catch {
        /* ignore */
      }
    }
    if (index === undefined) {
      anchor.removeAttribute('href')
      continue
    }
    anchor.setAttribute('href', '#')
    anchor.setAttribute('data-section', String(index))
    if (fragment) anchor.setAttribute('data-anchor', fragment)
  }
}

async function readToc(
  zip: JSZip,
  spineEl: Element | undefined,
  manifest: Map<string, ManifestItem>,
  indexByPath: Map<string, number>,
): Promise<TocEntry[]> {
  const entries: TocEntry[] = []

  const navItem = [...manifest.values()].find((item) =>
    item.properties.split(/\s+/).includes('nav'),
  )
  if (navItem) {
    const raw = await readText(zip, navItem.path)
    if (raw) {
      const doc = parseMarkup(raw, 'text/html')
      const navs = elements(doc, 'nav')
      const tocNav =
        navs.find((nav) => {
          const type =
            nav.getAttribute('epub:type') ??
            nav.getAttribute('type') ??
            ''
          return type.toLowerCase().includes('toc')
        }) ?? navs[0]
      const links = tocNav ? elements(tocNav, 'a') : elements(doc, 'a')
      for (const link of links) {
        const href = link.getAttribute('href')
        const label = link.textContent?.replace(/\s+/g, ' ').trim()
        if (!href || !label) continue
        const [pathPart, fragment] = href.split('#')
        const target = resolveHref(navItem.path, pathPart)
        const index = indexByPath.get(target)
        if (index === undefined) continue
        entries.push({ label, section: index, anchor: fragment })
      }
    }
  }

  if (entries.length === 0) {
    const tocId = spineEl?.getAttribute('toc')
    const ncx =
      (tocId ? manifest.get(tocId) : undefined) ??
      [...manifest.values()].find(
        (item) => item.mediaType === 'application/x-dtbncx+xml',
      )
    if (ncx) {
      const raw = await readText(zip, ncx.path)
      if (raw) {
        const doc = parseMarkup(raw)
        for (const point of elements(doc, 'navpoint')) {
          const label = textOf(point, 'text')
          const src = elements(point, 'content')[0]?.getAttribute('src')
          if (!label || !src) continue
          const [pathPart, fragment] = src.split('#')
          const target = resolveHref(ncx.path, pathPart)
          const index = indexByPath.get(target)
          if (index === undefined) continue
          entries.push({ label, section: index, anchor: fragment })
        }
      }
    }
  }

  return entries
}

/**
 * Parses an EPUB into sanitized HTML sections, ready to render into shadow
 * roots. All book CSS is deliberately discarded so the reader's typography
 * owns the page; images are rewritten to blob URLs.
 */
export async function parseEpub(
  data: ArrayBuffer,
  options: EpubOptions = {},
): Promise<ParsedEpub> {
  const zip = await JSZip.loadAsync(data)
  const objectUrls: string[] = []
  const revoke = () => {
    for (const url of objectUrls) URL.revokeObjectURL(url)
    objectUrls.length = 0
  }

  try {
    const containerFile = findZipFile(zip, 'META-INF/container.xml')
    if (!containerFile) {
      throw new Error('This file is missing its EPUB container.')
    }
    const containerDoc = parseMarkup(await containerFile.async('string'))
    const opfPath = elements(containerDoc, 'rootfile')[0]?.getAttribute(
      'full-path',
    )
    if (!opfPath) throw new Error('This EPUB has no package document.')

    const opfFile = findZipFile(zip, opfPath)
    if (!opfFile) {
      throw new Error('The EPUB package document could not be read.')
    }
    const opfDoc = parseMarkup(await opfFile.async('string'))

    const title = textOf(opfDoc, 'title') ?? 'Untitled'
    const author = textOf(opfDoc, 'creator')
    const language = textOf(opfDoc, 'language') ?? 'en'

    const manifest = new Map<string, ManifestItem>()
    for (const el of elements(opfDoc, 'item')) {
      const id = el.getAttribute('id')
      const href = el.getAttribute('href')
      if (!id || !href) continue
      manifest.set(id, {
        id,
        href,
        path: resolveHref(opfPath, href),
        mediaType: el.getAttribute('media-type') ?? guessMime(href),
        properties: el.getAttribute('properties') ?? '',
      })
    }

    const spineEl = elements(opfDoc, 'spine')[0]
    let spineItems = elements(spineEl ?? opfDoc, 'itemref')
      .map((el) => manifest.get(el.getAttribute('idref') ?? ''))
      .filter((item): item is ManifestItem => Boolean(item))

    if (spineItems.length === 0) {
      spineItems = [...manifest.values()].filter(isHtmlItem)
    }

    const cover = await readCover(zip, opfDoc, manifest)

    if (!options.includeSections) {
      return { title, author, language, cover, sections: [], toc: [], revoke }
    }

    const included = spineItems.filter(isHtmlItem)
    const indexByPath = new Map<string, number>()
    included.forEach((item, sectionIndex) => {
      indexByPath.set(item.path, sectionIndex)
      try {
        indexByPath.set(decodeURIComponent(item.path), sectionIndex)
      } catch {
        /* ignore */
      }
    })

    const sections: EpubSection[] = []
    for (let sectionIndex = 0; sectionIndex < included.length; sectionIndex++) {
      const item = included[sectionIndex]
      options.onProgress?.(
        `Typesetting chapter ${sectionIndex + 1} of ${included.length}`,
      )
      const raw = await readText(zip, item.path)
      if (!raw) continue

      const doc = parseMarkup(raw, 'text/html')
      const body = doc.body ?? elements(doc, 'body')[0] ?? doc.documentElement
      const sanitized = DOMPurify.sanitize(body.innerHTML, {
        FORBID_TAGS: [
          'script',
          'style',
          'iframe',
          'object',
          'embed',
          'form',
          'input',
          'button',
          'textarea',
          'select',
          'option',
          'video',
          'audio',
          'canvas',
          'link',
          'meta',
          'base',
        ],
        FORBID_ATTR: ['style', 'srcset', 'onerror', 'onclick', 'onload'],
        ALLOW_DATA_ATTR: false,
      })

      const template = document.createElement('template')
      template.innerHTML = sanitized
      const root = template.content

      await inlineImages(zip, item.path, root, objectUrls)
      rewriteLinks(root, item.path, indexByPath)

      const heading = root.querySelector('h1, h2, h3, h4')
      const label = heading?.textContent?.replace(/\s+/g, ' ').trim()

      const container = document.createElement('div')
      container.appendChild(root)

      sections.push({
        index: sections.length,
        id: item.id,
        html: container.innerHTML,
        label,
      })
    }

    const toc = await readToc(zip, spineEl, manifest, indexByPath)
    if (toc.length === 0) {
      sections.forEach((section) => {
        toc.push({
          label: section.label || `Section ${section.index + 1}`,
          section: section.index,
        })
      })
    }

    return { title, author, language, cover, sections, toc, revoke }
  } catch (error) {
    revoke()
    throw error
  }
}
