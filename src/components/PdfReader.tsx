import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react'
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist'
import { useWakeLock } from '../hooks/useWakeLock'
import type { TocEntry } from '../lib/epub'
import { PAPERS } from '../lib/papers'
import { openPdf, type OpenedPdf } from '../lib/pdf'
import { useAnnotations } from '../store/annotations'
import { useLibrary } from '../store/library'
import { useSettings } from '../store/settings'
import { useToasts } from '../store/toast'
import type { BookLocation, BookMeta } from '../types'
import { ReaderState } from './ReaderState'
import { ReaderSurface } from './ReaderSurface'
import type { SearchHit } from './SearchSheet'

interface PdfReaderProps {
  book: BookMeta
  blob: Blob
  onClose: () => void
}

const MIN_ZOOM = 1
const MAX_ZOOM = 3

export function PdfReader({ book, blob, onClose }: PdfReaderProps) {
  const initialPage = book.location?.type === 'pdf' ? book.location.page : 1
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null)
  const [toc, setToc] = useState<TocEntry[]>([])
  const [numPages, setNumPages] = useState(book.pageCount ?? 1)
  const [page, setPage] = useState(() => Math.max(1, initialPage))
  const [error, setError] = useState<string | null>(null)
  const [fit, setFit] = useState({ width: 0, height: 0 })
  // `zoom` drives the high-resolution re-render; `zoomRef` is the live value
  // used by gestures so pinching does not re-rasterise on every frame.
  const [zoom, setZoom] = useState(1)
  const zoomRef = useRef(1)
  const panRef = useRef({ x: 0, y: 0 })
  const viewportRef = useRef<HTMLDivElement>(null)
  const layerRef = useRef<HTMLDivElement>(null)
  const zoomTimer = useRef<number | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<
    | {
        kind: 'pan'
        startX: number
        startY: number
        panX: number
        panY: number
      }
    | {
        kind: 'pinch'
        startDist: number
        startZoom: number
        startPanX: number
        startPanY: number
        startMidX: number
        startMidY: number
      }
    | null
  >(null)

  // Page 1 is the start and the last page is the end, matching how scroll
  // progress reads in the EPUB reader.
  const progress = numPages > 1 ? (page - 1) / (numPages - 1) : 1

  const canvasRef = useRef<HTMLCanvasElement>(null)
  const renderRef = useRef<RenderTask | null>(null)

  const saveLocation = useLibrary((state) => state.saveLocation)
  const settings = useSettings()
  const preset = PAPERS[settings.paper]
  const pushToast = useToasts((state) => state.push)
  const bookmarks = useAnnotations((state) => state.bookmarks)
  const loadAnnotations = useAnnotations((state) => state.load)
  const clearAnnotations = useAnnotations((state) => state.clear)
  const toggleBookmark = useAnnotations((state) => state.toggleBookmark)
  useWakeLock(settings.wakeLock)

  useEffect(() => {
    void loadAnnotations(book.id)
    return () => clearAnnotations()
  }, [book.id, loadAnnotations, clearAnnotations])

  const applyTransform = useCallback(() => {
    const layer = layerRef.current
    if (!layer) return
    const { x, y } = panRef.current
    layer.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${zoomRef.current})`
  }, [])

  const clampPan = useCallback(() => {
    const viewport = viewportRef.current
    const layer = layerRef.current
    if (!viewport || !layer) return
    const z = zoomRef.current
    const maxX = Math.max(
      0,
      (layer.offsetWidth * z - viewport.clientWidth) / 2,
    )
    const maxY = Math.max(
      0,
      (layer.offsetHeight * z - viewport.clientHeight) / 2,
    )
    panRef.current = {
      x: Math.min(maxX, Math.max(-maxX, panRef.current.x)),
      y: Math.min(maxY, Math.max(-maxY, panRef.current.y)),
    }
  }, [])

  const commitZoom = useCallback((defer = false) => {
    if (zoomTimer.current) window.clearTimeout(zoomTimer.current)
    if (defer) {
      zoomTimer.current = window.setTimeout(
        () => setZoom(zoomRef.current),
        140,
      )
    } else {
      setZoom(zoomRef.current)
    }
  }, [])

  const zoomAt = useCallback(
    (target: number, clientX?: number, clientY?: number, defer = false) => {
      const viewport = viewportRef.current
      if (!viewport) return
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, target))
      const previous = zoomRef.current
      if (next === previous) return

      const rect = viewport.getBoundingClientRect()
      const point = {
        x: clientX === undefined ? 0 : clientX - (rect.left + rect.width / 2),
        y: clientY === undefined ? 0 : clientY - (rect.top + rect.height / 2),
      }

      if (next === MIN_ZOOM) {
        panRef.current = { x: 0, y: 0 }
      } else {
        // Keep the point under the fingers/cursor anchored while scaling.
        const ratio = next / previous
        panRef.current = {
          x: point.x - (point.x - panRef.current.x) * ratio,
          y: point.y - (point.y - panRef.current.y) * ratio,
        }
      }

      zoomRef.current = next
      clampPan()
      applyTransform()
      commitZoom(defer)
    },
    [applyTransform, clampPan, commitZoom],
  )

  useEffect(
    () => () => {
      if (zoomTimer.current) window.clearTimeout(zoomTimer.current)
    },
    [],
  )

  useEffect(() => {
    let cancelled = false
    let opened: OpenedPdf | null = null

    void (async () => {
      try {
        const buffer = await blob.arrayBuffer()
        opened = await openPdf(buffer)
        if (cancelled) {
          void opened.destroy().catch(() => {})
          return
        }
        setDoc(opened.doc)
        setNumPages(opened.doc.numPages)
        setPage((current) =>
          Math.min(Math.max(1, current), opened!.doc.numPages),
        )
        void extractPdfOutline(opened.doc).then((entries) => {
          if (!cancelled) setToc(entries)
        })
      } catch {
        if (!cancelled) setError('This PDF could not be opened.')
      }
    })()

    return () => {
      cancelled = true
      renderRef.current?.cancel()
      if (opened) void opened.destroy().catch(() => {})
    }
  }, [blob])

  // The fit element only exists once the document is ready, so re-attach the
  // observer when `doc` arrives rather than once on mount.
  useEffect(() => {
    const element = viewportRef.current
    if (!element) return
    const measure = () =>
      setFit({ width: element.clientWidth, height: element.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [doc])

  // Trackpad pinch (ctrl+wheel) zooms; a plain wheel pans once zoomed.
  useEffect(() => {
    if (!doc) return
    const viewport = viewportRef.current
    if (!viewport) return

    const onWheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault()
        zoomAt(
          zoomRef.current * Math.exp(-event.deltaY * 0.012),
          event.clientX,
          event.clientY,
          true,
        )
        return
      }
      if (zoomRef.current > MIN_ZOOM) {
        event.preventDefault()
        panRef.current = {
          x: panRef.current.x - event.deltaX,
          y: panRef.current.y - event.deltaY,
        }
        clampPan()
        applyTransform()
      }
    }

    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [doc, zoomAt, clampPan, applyTransform])

  useEffect(() => {
    if (!doc) return
    let cancelled = false

    void (async () => {
      try {
        const pdfPage = await doc.getPage(page)
        if (cancelled) return

        const canvas = canvasRef.current
        if (!canvas || fit.width === 0 || fit.height === 0) return

        const availableWidth = Math.max(120, fit.width)
        const availableHeight = Math.max(120, fit.height)
        const base = pdfPage.getViewport({ scale: 1 })
        const scale = Math.min(
          availableWidth / base.width,
          availableHeight / base.height,
        )
        const dpr = Math.min(window.devicePixelRatio || 1, 2.5)

        // Render extra pixels while zoomed so CSS scaling stays sharp, but
        // cap the canvas area so a 3× page cannot exhaust memory.
        const desired = scale * zoom * dpr
        let viewport = pdfPage.getViewport({ scale: desired })
        const maxPixels = 12_000_000
        const pixels = viewport.width * viewport.height
        if (pixels > maxPixels) {
          viewport = pdfPage.getViewport({
            scale: desired * Math.sqrt(maxPixels / pixels),
          })
        }

        canvas.width = Math.max(1, Math.floor(viewport.width))
        canvas.height = Math.max(1, Math.floor(viewport.height))
        canvas.style.width = `${Math.floor(base.width * scale)}px`
        canvas.style.height = `${Math.floor(base.height * scale)}px`

        renderRef.current?.cancel()
        const task = pdfPage.render({ canvas, viewport })
        renderRef.current = task
        await task.promise
        if (cancelled) return

        // Day mode: multiply the white page into the current paper colour so
        // the PDF sits on the same stock as the rest of the reader.
        if (!preset.night) {
          const context = canvas.getContext('2d')
          if (context) {
            context.globalCompositeOperation = 'multiply'
            context.fillStyle = preset.paper
            context.fillRect(0, 0, canvas.width, canvas.height)
            context.globalCompositeOperation = 'source-over'
          }
        }

        clampPan()
        applyTransform()
      } catch (cause) {
        const name = (cause as { name?: string } | null)?.name
        if (name !== 'RenderingCancelledException') console.error(cause)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    doc,
    page,
    fit.width,
    fit.height,
    preset.paper,
    preset.night,
    zoom,
    clampPan,
    applyTransform,
  ])

  const go = useCallback(
    (next: number) => {
      const target = Math.min(Math.max(1, next), numPages)
      setPage(target)
      panRef.current = { x: 0, y: 0 }
      applyTransform()
      const percent = numPages > 1 ? (target - 1) / (numPages - 1) : 1
      void saveLocation(book.id, { type: 'pdf', page: target }, percent)
    },
    [numPages, book.id, saveLocation, applyTransform],
  )

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      // Let form controls and open sheets own their keys.
      if (
        target?.closest(
          'input, textarea, select, [contenteditable="true"], dialog',
        )
      ) {
        return
      }
      // A focused button or link should still activate with Space/Enter.
      if (
        (event.key === ' ' || event.key === 'Enter') &&
        target?.closest('button, a')
      ) {
        return
      }

      if (
        event.key === 'ArrowRight' ||
        event.key === 'PageDown' ||
        event.key === ' '
      ) {
        event.preventDefault()
        go(page + 1)
      } else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
        event.preventDefault()
        go(page - 1)
      } else if (event.key === 'Home') {
        event.preventDefault()
        go(1)
      } else if (event.key === 'End') {
        event.preventDefault()
        go(numPages)
      } else if (event.key === '+' || event.key === '=') {
        event.preventDefault()
        zoomAt(zoomRef.current + 0.5)
      } else if (event.key === '-' || event.key === '_') {
        event.preventDefault()
        zoomAt(zoomRef.current - 0.5)
      } else if (event.key === '0') {
        event.preventDefault()
        zoomAt(MIN_ZOOM)
      }
    }

    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [go, page, numPages, zoomAt])

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const viewport = viewportRef.current
    if (!viewport) return

    viewport.setPointerCapture(event.pointerId)
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    if (pointers.current.size === 1) {
      gesture.current = {
        kind: 'pan',
        startX: event.clientX,
        startY: event.clientY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      }
    } else if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()]
      gesture.current = {
        kind: 'pinch',
        startDist: Math.hypot(a.x - b.x, a.y - b.y) || 1,
        startZoom: zoomRef.current,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        startMidX: (a.x + b.x) / 2,
        startMidY: (a.y + b.y) / 2,
      }
    }
  }

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    })

    const current = gesture.current
    if (!current) return

    if (current.kind === 'pan' && pointers.current.size === 1) {
      if (zoomRef.current === MIN_ZOOM) return
      panRef.current = {
        x: current.panX + (event.clientX - current.startX),
        y: current.panY + (event.clientY - current.startY),
      }
      clampPan()
      applyTransform()
      return
    }

    if (current.kind === 'pinch' && pointers.current.size >= 2) {
      const viewport = viewportRef.current
      if (!viewport) return
      const [a, b] = [...pointers.current.values()]
      const distance = Math.hypot(a.x - b.x, a.y - b.y) || 1
      const next = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, current.startZoom * (distance / current.startDist)),
      )

      const rect = viewport.getBoundingClientRect()
      const midX = (a.x + b.x) / 2 - (rect.left + rect.width / 2)
      const midY = (a.y + b.y) / 2 - (rect.top + rect.height / 2)
      const startMidX =
        current.startMidX - (rect.left + rect.width / 2)
      const startMidY =
        current.startMidY - (rect.top + rect.height / 2)
      const ratio = next / current.startZoom

      panRef.current = {
        x: midX - (startMidX - current.startPanX) * ratio,
        y: midY - (startMidY - current.startPanY) * ratio,
      }
      zoomRef.current = next
      clampPan()
      applyTransform()
    }
  }

  const handlePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId)
    const viewport = viewportRef.current
    if (viewport?.hasPointerCapture(event.pointerId)) {
      viewport.releasePointerCapture(event.pointerId)
    }

    if (pointers.current.size === 0) {
      gesture.current = null
      commitZoom()
    } else if (pointers.current.size === 1) {
      const [remaining] = [...pointers.current.values()]
      gesture.current = {
        kind: 'pan',
        startX: remaining.x,
        startY: remaining.y,
        panX: panRef.current.x,
        panY: panRef.current.y,
      }
    }
  }

  const handleDoubleClick = (event: ReactMouseEvent<HTMLDivElement>) => {
    zoomAt(
      zoomRef.current > MIN_ZOOM ? MIN_ZOOM : 2,
      event.clientX,
      event.clientY,
    )
  }

  const handleSearch = useCallback(
    async (query: string): Promise<SearchHit[]> => {
      if (!doc) return []
      const q = query.toLowerCase()
      const results: SearchHit[] = []
      for (let p = 1; p <= doc.numPages; p++) {
        const pdfPage = await doc.getPage(p)
        const content = await pdfPage.getTextContent()
        const text = content.items
          .map((item) => ('str' in item ? item.str : ''))
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
        const lower = text.toLowerCase()
        const idx = lower.indexOf(q)
        if (idx !== -1) {
          const start = Math.max(0, idx - 42)
          const end = Math.min(text.length, idx + query.length + 58)
          results.push({
            id: `pdf-${p}-${idx}`,
            label: `Page ${p}`,
            snippet: `${start > 0 ? '…' : ''}${text.slice(start, end)}${end < text.length ? '…' : ''}`,
            page: p,
          })
          if (results.length >= 30) break
        }
      }
      return results
    },
    [doc],
  )

  const isBookmarked = bookmarks.some(
    (b) => b.location.type === 'pdf' && b.location.page === page,
  )

  const handleToggleBookmark = useCallback(async () => {
    const added = await toggleBookmark(
      book.id,
      { type: 'pdf', page },
      `Page ${page} of ${numPages}`,
    )
    pushToast(added ? 'Page bookmarked.' : 'Bookmark removed.')
  }, [book.id, numPages, page, pushToast, toggleBookmark])

  const handleJumpLocation = useCallback(
    (loc: BookLocation) => {
      if (loc.type === 'pdf') go(loc.page)
    },
    [go],
  )

  if (error) {
    return <ReaderState kind="error" message={error} onClose={onClose} />
  }

  if (!doc) {
    return (
      <ReaderState
        kind="loading"
        message="Opening your PDF…"
        onClose={onClose}
      />
    )
  }

  return (
    <ReaderSurface
      book={book}
      progress={progress}
      onClose={onClose}
      flashKey={page}
      toc={toc}
      activeSection={page - 1}
      onSelectToc={(entry) => go(entry.section + 1)}
      bookmarked={isBookmarked}
      onToggleBookmark={() => void handleToggleBookmark()}
      onSearch={handleSearch}
      onSelectSearchHit={(hit) => {
        if (hit.page !== undefined) go(hit.page)
      }}
      onJumpLocation={handleJumpLocation}
      bottomBar={
        <div className="pdf-controls">
          <div className="pdf-pager" role="group" aria-label="Page navigation">
            <button
              type="button"
              onClick={() => go(page - 1)}
              disabled={page <= 1}
              aria-label="Previous page"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="tabular-nums">
              {page} <span className="opacity-45">/</span> {numPages}
            </span>
            <button
              type="button"
              onClick={() => go(page + 1)}
              disabled={page >= numPages}
              aria-label="Next page"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          <div className="pdf-zoom" role="group" aria-label="Zoom">
            <button
              type="button"
              onClick={() => zoomAt(zoomRef.current - 0.5)}
              disabled={zoom <= MIN_ZOOM}
              aria-label="Zoom out"
            >
              <Minus size={14} />
            </button>
            <button
              type="button"
              className="pdf-zoom-value tabular-nums"
              onClick={() => zoomAt(MIN_ZOOM)}
              aria-label={`${Math.round(zoom * 100)}% zoom, fit page`}
              title="Fit page"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => zoomAt(zoomRef.current + 0.5)}
              disabled={zoom >= MAX_ZOOM}
              aria-label="Zoom in"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>
      }
    >
      <div className="pdf-stage">
        <div
          className={`pdf-fit${zoom > MIN_ZOOM ? ' pdf-fit-zoomed' : ''}`}
          ref={viewportRef}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onDoubleClick={handleDoubleClick}
        >
          <div className="pdf-layer" ref={layerRef}>
            <canvas
              ref={canvasRef}
              className={
                preset.night ? 'pdf-canvas pdf-canvas-night' : 'pdf-canvas'
              }
              role="img"
              aria-label={`Page ${page} of ${numPages}`}
            />
          </div>
        </div>
      </div>
    </ReaderSurface>
  )
}

async function extractPdfOutline(doc: PDFDocumentProxy): Promise<TocEntry[]> {
  try {
    const outline = await doc.getOutline()
    if (!outline || outline.length === 0) return []
    const entries: TocEntry[] = []

    const walk = async (
      items: NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>,
      depth: number,
    ) => {
      for (const item of items) {
        let pageIndex = 0
        try {
          let dest = item.dest
          if (typeof dest === 'string') {
            dest = await doc.getDestination(dest)
          }
          if (Array.isArray(dest) && dest[0]) {
            pageIndex = await doc.getPageIndex(dest[0] as never)
          }
        } catch {
          pageIndex = 0
        }
        const prefix = depth > 0 ? `${'  '.repeat(depth)}` : ''
        entries.push({
          label: `${prefix}${item.title || `Page ${pageIndex + 1}`}`,
          section: pageIndex,
        })
        if (item.items?.length) {
          await walk(item.items, Math.min(3, depth + 1))
        }
      }
    }

    await walk(outline, 0)
    return entries
  } catch {
    return []
  }
}
