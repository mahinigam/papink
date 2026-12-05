import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type UIEvent,
} from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { parseEpub, type ParsedEpub } from '../lib/epub'
import { countWords, formatMinutesLeft, stripHtml } from '../lib/text'
import { useAnnotations } from '../store/annotations'
import { useLibrary } from '../store/library'
import { useSettings } from '../store/settings'
import { useToasts } from '../store/toast'
import type { Annotation, BookLocation, BookMeta } from '../types'
import { useWakeLock } from '../hooks/useWakeLock'
import { ReaderState } from './ReaderState'
import { ReaderSurface } from './ReaderSurface'
import type { SearchHit } from './SearchSheet'
import { SelectionBar, type SelectionTarget } from './SelectionBar'
import { ShadowHtml } from './ShadowHtml'

interface EpubReaderProps {
  book: BookMeta
  blob: Blob
  onClose: () => void
}

export function EpubReader({ book, blob, onClose }: EpubReaderProps) {
  const [parsed, setParsed] = useState<ParsedEpub | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loadingMessage, setLoadingMessage] = useState('Opening your book…')
  const [progress, setProgress] = useState(book.percent ?? 0)
  const [activeSection, setActiveSection] = useState(0)
  const [activeRatio, setActiveRatio] = useState(0)
  const [flashKey, setFlashKey] = useState(0)
  const [pageInfo, setPageInfo] = useState({ current: 1, total: 1 })
  const [pageLayout, setPageLayout] = useState({ colWidth: 600, padX: 28 })
  const [selection, setSelection] = useState<SelectionTarget | null>(null)

  const scrollRef = useRef<HTMLDivElement>(null)
  const sectionEls = useRef(new Map<number, HTMLElement>())
  const saveTimer = useRef<number | null>(null)
  const ticking = useRef(false)
  const lastLocation = useRef<{
    section: number
    ratio: number
    percent: number
  } | null>(null)

  const saveLocation = useLibrary((state) => state.saveLocation)
  const justify = useSettings((state) => state.justify)
  const readingMode = useSettings((state) => state.readingMode)
  const bionic = useSettings((state) => state.bionic)
  const wakeLock = useSettings((state) => state.wakeLock)
  const pushToast = useToasts((state) => state.push)
  useWakeLock(wakeLock)

  const annotations = useAnnotations((state) => state.annotations)
  const bookmarks = useAnnotations((state) => state.bookmarks)
  const loadAnnotations = useAnnotations((state) => state.load)
  const clearAnnotations = useAnnotations((state) => state.clear)
  const addAnnotation = useAnnotations((state) => state.addAnnotation)
  const updateAnnotation = useAnnotations((state) => state.updateAnnotation)
  const removeAnnotation = useAnnotations((state) => state.removeAnnotation)
  const toggleBookmark = useAnnotations((state) => state.toggleBookmark)

  useEffect(() => {
    void loadAnnotations(book.id)
    return () => clearAnnotations()
  }, [book.id, loadAnnotations, clearAnnotations])

  useEffect(() => {
    let cancelled = false
    let cleanup: (() => void) | undefined

    void (async () => {
      try {
        const buffer = await blob.arrayBuffer()
        const result = await parseEpub(buffer, {
          includeSections: true,
          onProgress: setLoadingMessage,
        })
        if (cancelled) {
          result.revoke()
          return
        }
        cleanup = result.revoke
        setParsed(result)
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : 'This EPUB could not be opened.',
          )
        }
      }
    })()

    return () => {
      cancelled = true
      cleanup?.()
    }
  }, [blob])

  const sectionStats = useMemo(() => {
    if (!parsed) return []
    return parsed.sections.map((section) => {
      const plain = stripHtml(section.html)
      return { plain, words: countWords(plain) }
    })
  }, [parsed])

  const sectionTitles = useMemo(() => {
    const map = new Map<number, string>()
    if (!parsed) return map
    for (const entry of parsed.toc) {
      if (!map.has(entry.section)) map.set(entry.section, entry.label)
    }
    return map
  }, [parsed])

  const annotationsBySection = useMemo(() => {
    const map = new Map<number, Annotation[]>()
    for (const item of annotations) {
      const list = map.get(item.section)
      if (list) list.push(item)
      else map.set(item.section, [item])
    }
    return map
  }, [annotations])

  const { chapterTimeText, bookTimeText } = useMemo(() => {
    if (sectionStats.length === 0) {
      return { chapterTimeText: undefined, bookTimeText: undefined }
    }
    const current = sectionStats[activeSection]?.words ?? 0
    const chapterRemaining = Math.round(current * (1 - activeRatio))
    let bookRemaining = chapterRemaining
    for (let i = activeSection + 1; i < sectionStats.length; i++) {
      bookRemaining += sectionStats[i].words
    }
    return {
      chapterTimeText: `${formatMinutesLeft(chapterRemaining)} in chapter`,
      bookTimeText: `${formatMinutesLeft(bookRemaining)} in book`,
    }
  }, [sectionStats, activeSection, activeRatio])

  const persistProgress = useCallback(
    (section: number, ratio: number, overall: number) => {
      setProgress(overall)
      setActiveSection(section)
      setActiveRatio(ratio)
      lastLocation.current = { section, ratio, percent: overall }

      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        void saveLocation(
          book.id,
          { type: 'epub', section, ratio },
          overall,
        )
      }, 800)
    },
    [book.id, saveLocation],
  )

  const syncPaginatedMetrics = useCallback(() => {
    const scroller = scrollRef.current
    if (!scroller || readingMode !== 'paginated' || !parsed) return
    const stride = Math.max(1, scroller.clientWidth)
    const total = Math.max(1, Math.round(scroller.scrollWidth / stride))
    const current = Math.min(
      total - 1,
      Math.max(0, Math.round(scroller.scrollLeft / stride)),
    )
    setPageInfo({ current: current + 1, total })

    const scrollerRect = scroller.getBoundingClientRect()
    const midX = scrollerRect.left + stride * 0.5
    let foundSection = 0
    for (let i = 0; i < parsed.sections.length; i++) {
      const el = sectionEls.current.get(i)
      if (!el) continue
      const rect = el.getBoundingClientRect()
      if (rect.left <= midX) foundSection = i
      else break
    }
    const overall = total > 1 ? current / (total - 1) : 1
    persistProgress(foundSection, 0, overall)
  }, [parsed, persistProgress, readingMode])

  // Measure viewport for paginated column sizing.
  useEffect(() => {
    const scroller = scrollRef.current
    if (!scroller || readingMode !== 'paginated') return

    const updateLayout = () => {
      const width = scroller.clientWidth
      if (!width) return
      const padX = Math.max(20, Math.min(48, Math.round(width * 0.06)))
      const colWidth = Math.max(240, width - padX * 2)
      setPageLayout({ colWidth, padX })
      requestAnimationFrame(syncPaginatedMetrics)
    }

    updateLayout()
    const observer = new ResizeObserver(updateLayout)
    observer.observe(scroller)
    return () => observer.disconnect()
  }, [readingMode, parsed, syncPaginatedMetrics])

  // Restore the saved position once layout (and fonts) have settled.
  useEffect(() => {
    if (!parsed) return
    const scroller = scrollRef.current
    const location = book.location
    if (!scroller || !location || location.type !== 'epub') return

    let cancelled = false
    const apply = () => {
      if (cancelled) return
      const element = sectionEls.current.get(location.section)
      if (!element) return
      const base = scroller.getBoundingClientRect()
      const rect = element.getBoundingClientRect()
      if (readingMode === 'paginated') {
        const stride = Math.max(1, scroller.clientWidth)
        const offsetLeft = scroller.scrollLeft + rect.left - base.left
        const targetPage = Math.max(0, Math.floor(offsetLeft / stride))
        scroller.scrollLeft = targetPage * stride
        syncPaginatedMetrics()
      } else {
        scroller.scrollTop = Math.max(
          0,
          scroller.scrollTop +
            rect.top -
            base.top +
            location.ratio * element.offsetHeight -
            8,
        )
      }
    }

    const frame = requestAnimationFrame(() => {
      apply()
      void document.fonts.ready.then(() => {
        if (!cancelled) requestAnimationFrame(apply)
      })
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [parsed, book.location, readingMode, syncPaginatedMetrics])

  const handleScroll = useCallback(
    (event: UIEvent<HTMLDivElement>) => {
      if (readingMode === 'paginated') return
      const scroller = event.currentTarget
      if (ticking.current) return
      ticking.current = true
      setSelection(null)

      requestAnimationFrame(() => {
        ticking.current = false
        if (!parsed) return

        const total = parsed.sections.length
        if (total === 0) return

        const line =
          scroller.getBoundingClientRect().top +
          Math.min(180, scroller.clientHeight * 0.24)

        let index = 0
        let ratio = 0

        for (let i = 0; i < total; i++) {
          const element = sectionEls.current.get(i)
          if (!element) continue
          const rect = element.getBoundingClientRect()
          if (rect.top <= line) {
            index = i
            ratio =
              rect.height > 0
                ? Math.min(1, Math.max(0, (line - rect.top) / rect.height))
                : 0
          } else {
            break
          }
        }

        const overall = total > 1 ? (index + ratio) / total : 0
        persistProgress(index, ratio, overall)
      })
    },
    [parsed, persistProgress, readingMode],
  )

  const turnPage = useCallback(
    (delta: -1 | 1): boolean => {
      const scroller = scrollRef.current
      if (!scroller || readingMode !== 'paginated') return false
      setSelection(null)
      const stride = Math.max(1, scroller.clientWidth)
      const maxPage = Math.max(0, Math.round(scroller.scrollWidth / stride) - 1)
      const current = Math.round(scroller.scrollLeft / stride)
      const next = Math.min(maxPage, Math.max(0, current + delta))
      if (next === current) return false
      scroller.scrollLeft = next * stride
      setFlashKey((v) => v + 1)
      syncPaginatedMetrics()
      return true
    },
    [readingMode, syncPaginatedMetrics],
  )

  useEffect(() => {
    if (readingMode !== 'paginated') return
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
          target.closest('dialog[open]'))
      ) {
        return
      }
      if (
        event.key === 'ArrowRight' ||
        event.key === 'PageDown' ||
        event.key === ' '
      ) {
        event.preventDefault()
        turnPage(1)
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        turnPage(-1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [readingMode, turnPage])

  // Flush the reading position if the reader closes before the debounce fires.
  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      const last = lastLocation.current
      if (last) {
        void saveLocation(
          book.id,
          { type: 'epub', section: last.section, ratio: last.ratio },
          last.percent,
        )
      }
    }
  }, [book.id, saveLocation])

  const scrollToElement = useCallback(
    (el: HTMLElement) => {
      const scroller = scrollRef.current
      if (!scroller) return
      const base = scroller.getBoundingClientRect()
      const rect = el.getBoundingClientRect()
      if (readingMode === 'paginated') {
        const stride = Math.max(1, scroller.clientWidth)
        const offsetLeft = scroller.scrollLeft + rect.left - base.left
        const targetPage = Math.max(0, Math.floor(offsetLeft / stride))
        scroller.scrollLeft = targetPage * stride
        setFlashKey((v) => v + 1)
        syncPaginatedMetrics()
      } else {
        scroller.scrollTo({
          top: Math.max(0, scroller.scrollTop + rect.top - base.top - 20),
          behavior: 'auto',
        })
      }
    },
    [readingMode, syncPaginatedMetrics],
  )

  const scrollToAnchor = useCallback(
    (anchor: string): boolean => {
      for (const section of sectionEls.current.values()) {
        const found = section.shadowRoot?.getElementById(anchor)
        if (!found) continue
        scrollToElement(found)
        return true
      }
      return false
    },
    [scrollToElement],
  )

  const scrollToSection = useCallback(
    (index: number, anchor?: string) => {
      setSelection(null)
      if (anchor && scrollToAnchor(anchor)) return
      const element = sectionEls.current.get(index)
      if (!element) return
      scrollToElement(element)
    },
    [scrollToAnchor, scrollToElement],
  )

  // Resolve internal EPUB links, including cross-chapter and footnote anchors.
  useEffect(() => {
    if (!parsed) return
    const scroller = scrollRef.current
    if (!scroller) return

    const onClick = (event: MouseEvent) => {
      const anchor = event
        .composedPath()
        .find((node): node is HTMLAnchorElement => node instanceof HTMLAnchorElement)
      if (!anchor) return

      const sectionAttr = anchor.getAttribute('data-section')
      const anchorAttr = anchor.getAttribute('data-anchor')
      if (sectionAttr === null && !anchorAttr) return

      event.preventDefault()

      if (sectionAttr !== null) {
        const index = Number.parseInt(sectionAttr, 10)
        if (Number.isFinite(index)) {
          scrollToSection(index, anchorAttr ?? undefined)
        }
        return
      }

      if (anchorAttr) scrollToAnchor(anchorAttr)
    }

    scroller.addEventListener('click', onClick)
    return () => scroller.removeEventListener('click', onClick)
  }, [parsed, scrollToAnchor, scrollToSection])

  const handleSearch = useCallback(
    (query: string): SearchHit[] => {
      const q = query.toLowerCase()
      const results: SearchHit[] = []
      for (let i = 0; i < sectionStats.length; i++) {
        const text = sectionStats[i].plain
        const lower = text.toLowerCase()
        let pos = 0
        while ((pos = lower.indexOf(q, pos)) !== -1) {
          const start = Math.max(0, pos - 42)
          const end = Math.min(text.length, pos + query.length + 58)
          const snippet = `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`
          results.push({
            id: `${i}-${pos}`,
            label: sectionTitles.get(i) ?? `Section ${i + 1}`,
            snippet,
            section: i,
            quote: text.slice(pos, pos + query.length),
          })
          if (results.length >= 30) return results
          pos += query.length
        }
      }
      return results
    },
    [sectionStats, sectionTitles],
  )

  const handleJumpLocation = useCallback(
    (loc: BookLocation) => {
      if (loc.type !== 'epub') return
      scrollToSection(loc.section)
    },
    [scrollToSection],
  )

  const isBookmarked = bookmarks.some(
    (b) =>
      b.location.type === 'epub' &&
      b.location.section === activeSection &&
      Math.abs(b.location.ratio - activeRatio) < 0.06,
  )

  const handleToggleBookmark = useCallback(async () => {
    const label = `${sectionTitles.get(activeSection) ?? `Section ${activeSection + 1}`} · ${Math.round(progress * 100)}%`
    const added = await toggleBookmark(
      book.id,
      { type: 'epub', section: activeSection, ratio: activeRatio },
      label,
    )
    pushToast(added ? 'Page bookmarked.' : 'Bookmark removed.')
  }, [
    activeRatio,
    activeSection,
    book.id,
    progress,
    pushToast,
    sectionTitles,
    toggleBookmark,
  ])

  if (error) {
    return <ReaderState kind="error" message={error} onClose={onClose} />
  }

  if (!parsed) {
    return (
      <ReaderState kind="loading" message={loadingMessage} onClose={onClose} />
    )
  }

  const paginatedBottomBar =
    readingMode === 'paginated' ? (
      <div
        className="flex items-center gap-1 rounded-full border px-2 py-1 backdrop-blur-md"
        style={{
          background: 'color-mix(in srgb, var(--paper) 76%, transparent)',
          borderColor: 'color-mix(in srgb, var(--ink) 12%, transparent)',
        }}
      >
        <button
          type="button"
          onClick={() => turnPage(-1)}
          disabled={pageInfo.current <= 1}
          className="rounded-full p-1.5 disabled:opacity-30"
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="px-2 text-[0.72rem] tabular-nums">
          {pageInfo.current} / {pageInfo.total}
        </span>
        <button
          type="button"
          onClick={() => turnPage(1)}
          disabled={pageInfo.current >= pageInfo.total}
          className="rounded-full p-1.5 disabled:opacity-30"
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    ) : undefined

  return (
    <>
      <ReaderSurface
        book={book}
        progress={progress}
        onClose={onClose}
        scrollRef={scrollRef}
        scrollClassName={
          readingMode === 'paginated' ? 'reader-paginated' : 'reader-scroll'
        }
        onScroll={handleScroll}
        onTapZone={(zone) => {
          if (selection) {
            setSelection(null)
            return true
          }
          if (readingMode !== 'paginated') return false
          if (zone === 'left') return turnPage(-1)
          if (zone === 'right') return turnPage(1)
          return false
        }}
        toc={parsed.toc}
        activeSection={activeSection}
        onSelectToc={(entry) => scrollToSection(entry.section, entry.anchor)}
        bottomBar={paginatedBottomBar}
        flashKey={flashKey}
        bookmarked={isBookmarked}
        onToggleBookmark={() => void handleToggleBookmark()}
        onSearch={handleSearch}
        onSelectSearchHit={(hit) => {
          if (hit.section !== undefined) scrollToSection(hit.section)
        }}
        sectionTitles={sectionTitles}
        onJumpLocation={handleJumpLocation}
        chapterTimeText={chapterTimeText}
        bookTimeText={bookTimeText}
      >
        <div
          className={
            readingMode === 'paginated'
              ? 'reader-prose-paginated'
              : 'reader-prose'
          }
          lang={parsed.language || 'en'}
          style={
            readingMode === 'paginated'
              ? ({
                  '--page-col-width': `${pageLayout.colWidth}px`,
                  '--page-pad-x': `${pageLayout.padX}px`,
                } as CSSProperties)
              : undefined
          }
        >
          {parsed.sections.map((section, index) => (
            <section
              key={section.id || index}
              id={`sec-${index}`}
              className="epub-section"
              ref={(element) => {
                if (element) sectionEls.current.set(index, element)
                else sectionEls.current.delete(index)
              }}
            >
              <ShadowHtml
                html={section.html}
                justify={justify}
                annotations={annotationsBySection.get(index)}
                bionic={bionic}
                onSelectText={(payload) =>
                  setSelection({
                    kind: 'new',
                    section: index,
                    ...payload,
                  })
                }
                onClickHighlight={(id, rect) => {
                  const found = annotations.find((a) => a.id === id)
                  if (found) {
                    setSelection({ kind: 'existing', annotation: found, rect })
                  }
                }}
              />
            </section>
          ))}
        </div>
      </ReaderSurface>

      {selection ? (
        <SelectionBar
          target={selection}
          onHighlight={(color, note) => {
            if (selection.kind !== 'new') return
            void addAnnotation({
              bookId: book.id,
              section: selection.section,
              quote: selection.quote,
              prefix: selection.prefix,
              suffix: selection.suffix,
              color,
              note,
            })
            window.getSelection()?.removeAllRanges()
          }}
          onUpdate={(id, patch) => void updateAnnotation(id, patch)}
          onDelete={(id) => void removeAnnotation(id)}
          onCopy={(text) => {
            void navigator.clipboard?.writeText(text)
            pushToast('Copied quote.')
          }}
          onClose={() => setSelection(null)}
        />
      ) : null}
    </>
  )
}
