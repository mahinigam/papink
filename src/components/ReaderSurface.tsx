import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
  type UIEvent,
} from 'react'
import {
  ArrowLeft,
  Bookmark,
  Highlighter,
  ListTree,
  Maximize2,
  Minimize2,
  Search,
  Sun,
  Type,
} from 'lucide-react'
import { useEdgeBrightnessGesture } from '../hooks/useEdgeBrightnessGesture'
import { useFullscreen } from '../hooks/useFullscreen'
import { usePaperTheme } from '../hooks/usePaperTheme'
import type { TocEntry } from '../lib/epub'
import { useSettings } from '../store/settings'
import { useToasts } from '../store/toast'
import type { BookLocation, BookMeta, FooterMode } from '../types'
import { FrontlightHud } from './FrontlightHud'
import { NotebookSheet } from './NotebookSheet'
import { OnboardingDialog } from './OnboardingDialog'
import { PaperBackLayers, PaperFrontlightLayers } from './PaperLayers'
import { QuickLightPopover } from './QuickLightPopover'
import { SearchSheet, type SearchHit } from './SearchSheet'
import { SettingsSheet } from './SettingsSheet'
import { TocSheet } from './TocSheet'

interface ReaderSurfaceProps {
  book: BookMeta
  progress: number
  onClose: () => void
  children: ReactNode
  scrollRef?: RefObject<HTMLDivElement | null>
  scrollClassName?: string
  onScroll?: (event: UIEvent<HTMLDivElement>) => void
  onTapZone?: (zone: 'left' | 'right' | 'center') => boolean
  toc?: TocEntry[]
  activeSection?: number
  onSelectToc?: (entry: TocEntry) => void
  bottomBar?: ReactNode
  flashKey?: number
  bookmarked?: boolean
  onToggleBookmark?: () => void
  onSearch?: (query: string) => Promise<SearchHit[]> | SearchHit[]
  onSelectSearchHit?: (hit: SearchHit) => void
  sectionTitles?: Map<number, string>
  onJumpLocation?: (location: BookLocation, quote?: string) => void
  chapterTimeText?: string
  bookTimeText?: string
}

const FOOTER_MODES: FooterMode[] = ['percent', 'chapterTime', 'bookTime']

export function ReaderSurface({
  book,
  progress,
  onClose,
  children,
  scrollRef,
  scrollClassName = 'reader-scroll',
  onScroll,
  onTapZone,
  toc,
  activeSection = 0,
  onSelectToc,
  bottomBar,
  flashKey,
  bookmarked = false,
  onToggleBookmark,
  onSearch,
  onSelectSearchHit,
  sectionTitles,
  onJumpLocation,
  chapterTimeText,
  bookTimeText,
}: ReaderSurfaceProps) {
  const { style, settings, effectiveWarmth } = usePaperTheme()
  const refresh = settings.refresh
  const focusRuler = settings.focusRuler
  const footerMode = settings.footerMode
  const setSetting = useSettings((state) => state.set)
  const setBrightness = useSettings((state) => state.setBrightness)
  const setOnboarded = useSettings((state) => state.setOnboarded)
  const pushToast = useToasts((state) => state.push)
  const {
    supported: fullscreenSupported,
    isFullscreen,
    toggle: toggleFullscreen,
    exit: exitFullscreen,
  } = useFullscreen()

  const [settingsOpen, setSettingsOpen] = useState(false)
  const [tocOpen, setTocOpen] = useState(false)
  const [notebookOpen, setNotebookOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [lightOpen, setLightOpen] = useState(false)
  const [chrome, setChrome] = useState(true)
  const [flash, setFlash] = useState(0)
  const [rulerY, setRulerY] = useState(44)

  const hideTimer = useRef<number | null>(null)
  const lastTop = useRef(0)
  const lastMove = useRef(0)
  const down = useRef<{ x: number; y: number; t: number } | null>(null)
  const previousFlash = useRef(flashKey)
  const sheetRef = useRef<HTMLDivElement>(null)
  const lightTriggerRef = useRef<HTMLButtonElement>(null)
  const pinned =
    settingsOpen ||
    tocOpen ||
    notebookOpen ||
    searchOpen ||
    lightOpen ||
    !settings.onboarded
  // Sheets keep the chrome up even if the idle timer already hid it.
  const chromeVisible = pinned || chrome

  const {
    isDragging,
    hudVisible,
    brightnessPct,
    consumeSuppressedTap,
    flashHud,
  } = useEdgeBrightnessGesture({
    sheetRef,
    enabled: settings.edgeBrightnessGesture && !pinned,
  })

  const showChrome = useCallback(() => {
    setChrome(true)
    if (hideTimer.current) window.clearTimeout(hideTimer.current)
    hideTimer.current = window.setTimeout(() => setChrome(false), 3800)
  }, [])

  useEffect(() => {
    if (hideTimer.current) window.clearTimeout(hideTimer.current)
    if (pinned) return
    hideTimer.current = window.setTimeout(() => setChrome(false), 3800)
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current)
    }
  }, [pinned])

  useEffect(() => {
    if (flashKey === undefined) return
    if (
      previousFlash.current !== undefined &&
      previousFlash.current !== flashKey &&
      refresh
    ) {
      setFlash((value) => value + 1)
    }
    previousFlash.current = flashKey
  }, [flashKey, refresh])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) {
        return
      }
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault()
        const current = useSettings.getState().brightness
        const delta = event.key === 'ArrowUp' ? 0.05 : -0.05
        setBrightness(Math.min(1, Math.max(0, current + delta)))
        flashHud()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [setBrightness, flashHud])

  const handleToggleFullscreen = useCallback(() => {
    void toggleFullscreen().then((entered) => {
      if (entered) pushToast('Quiet Study · Press F or Esc to exit')
    })
  }, [toggleFullscreen, pushToast])

  useEffect(() => {
    if (!fullscreenSupported) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (event.key !== 'f' && event.key !== 'F') return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) ||
          target.closest('dialog[open]'))
      ) {
        return
      }
      event.preventDefault()
      handleToggleFullscreen()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [fullscreenSupported, handleToggleFullscreen])

  useEffect(
    () => () => {
      void exitFullscreen()
    },
    [exitFullscreen],
  )

  const handleScroll = (event: UIEvent<HTMLDivElement>) => {
    const top = event.currentTarget.scrollTop
    const delta = top - lastTop.current
    lastTop.current = top
    if (!pinned && Math.abs(delta) > 6) {
      if (delta > 0 && top > 40) setChrome(false)
      else if (delta < 0) showChrome()
    }
    onScroll?.(event)
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    down.current = { x: event.clientX, y: event.clientY, t: Date.now() }
  }

  const handlePointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    const start = down.current
    down.current = null
    if (consumeSuppressedTap()) return
    if (!start || pinned) return
    const distance = Math.hypot(event.clientX - start.x, event.clientY - start.y)
    if (distance > 8 || Date.now() - start.t > 420) return

    const path = event.nativeEvent.composedPath()
    const interactive = path.some(
      (node) =>
        node instanceof HTMLElement &&
        ['A', 'BUTTON', 'INPUT', 'TEXTAREA', 'SELECT', 'MARK'].includes(
          node.tagName,
        ),
    )
    if (interactive) return
    if (window.getSelection()?.toString()) return

    if (onTapZone && sheetRef.current) {
      const rect = sheetRef.current.getBoundingClientRect()
      const relX = (event.clientX - rect.left) / Math.max(1, rect.width)
      const zone = relX < 0.24 ? 'left' : relX > 0.76 ? 'right' : 'center'
      if (onTapZone(zone)) return
    }

    setChrome((visible) => !visible)
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (focusRuler && sheetRef.current) {
      const rect = sheetRef.current.getBoundingClientRect()
      const pct = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 100
      setRulerY(Math.min(88, Math.max(12, pct)))
    }
    if (pinned) return
    const now = Date.now()
    if (!chrome || now - lastMove.current > 900) {
      lastMove.current = now
      showChrome()
    }
  }

  const cycleFooterMode = () => {
    const available = FOOTER_MODES.filter((mode) => {
      if (mode === 'chapterTime') return Boolean(chapterTimeText)
      if (mode === 'bookTime') return Boolean(bookTimeText)
      return true
    })
    if (available.length <= 1) return
    const idx = available.indexOf(footerMode)
    const next = available[(idx + 1) % available.length]
    setSetting('footerMode', next)
  }

  const percentText = `${Math.round(Math.min(1, Math.max(0, progress)) * 100)}%`
  const footerLabel =
    footerMode === 'chapterTime' && chapterTimeText
      ? `${chapterTimeText} · ${percentText}`
      : footerMode === 'bookTime' && bookTimeText
        ? `${bookTimeText} · ${percentText}`
        : percentText

  return (
    <div
      className="reader-root"
      style={style}
      data-paper={settings.paper}
      data-fullscreen={isFullscreen ? 'true' : 'false'}
      data-gesture-dragging={isDragging ? 'true' : 'false'}
    >
      <div
        ref={sheetRef}
        className="paper-sheet"
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerMove={handlePointerMove}
      >
        <PaperBackLayers showGrain={settings.grain > 0} />

        {bookmarked ? (
          <div className="bookmark-ribbon" aria-hidden="true" />
        ) : null}

        <main
          className={scrollClassName}
          ref={scrollRef}
          onScroll={handleScroll}
        >
          {children}
        </main>

        <PaperFrontlightLayers showVignette={settings.vignette > 0} />

        {focusRuler ? (
          <div
            className="focus-ruler"
            style={{ ['--ruler-y' as string]: `${rulerY}%` }}
            aria-hidden="true"
          />
        ) : null}

        <div className="paper-grain" aria-hidden="true" />
        {flash > 0 ? (
          <div key={flash} className="paper-flash" aria-hidden="true" />
        ) : null}

        <div
          className="pointer-events-none absolute inset-x-0 top-0 z-30 h-28 transition-opacity duration-200"
          style={{
            opacity: chromeVisible ? 1 : 0,
            background:
              'linear-gradient(to bottom, color-mix(in srgb, var(--paper) 88%, transparent), transparent)',
          }}
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 z-30 h-32 transition-opacity duration-200"
          style={{
            opacity: chromeVisible ? 1 : 0,
            background:
              'linear-gradient(to top, color-mix(in srgb, var(--paper) 88%, transparent), transparent)',
          }}
          aria-hidden="true"
        />

        <div
          className={`pointer-events-none absolute inset-x-0 top-0 z-50 flex items-center justify-between p-3 transition-opacity duration-200 ${
            chromeVisible ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
        >
          <button
            type="button"
            className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
            onClick={onClose}
            aria-label="Back to library"
            onFocus={showChrome}
          >
            <ArrowLeft size={18} />
          </button>

          <div className="flex items-center gap-2">
            {onSearch ? (
              <button
                type="button"
                className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
                onClick={() => setSearchOpen(true)}
                aria-label="Search book"
                onFocus={showChrome}
              >
                <Search size={16} />
              </button>
            ) : null}
            {onJumpLocation ? (
              <button
                type="button"
                className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
                onClick={() => setNotebookOpen(true)}
                aria-label="Notebook"
                onFocus={showChrome}
              >
                <Highlighter size={16} />
              </button>
            ) : null}
            {onToggleBookmark ? (
              <button
                type="button"
                className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
                onClick={onToggleBookmark}
                aria-label={bookmarked ? 'Remove bookmark' : 'Bookmark page'}
                aria-pressed={bookmarked}
                onFocus={showChrome}
              >
                <Bookmark
                  size={16}
                  fill={bookmarked ? 'currentColor' : 'none'}
                />
              </button>
            ) : null}
            {toc && toc.length > 0 ? (
              <button
                type="button"
                className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
                onClick={() => setTocOpen(true)}
                aria-label="Contents"
                onFocus={showChrome}
              >
                <ListTree size={17} />
              </button>
            ) : null}
            <button
              ref={lightTriggerRef}
              type="button"
              className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
              onClick={() => setLightOpen((open) => !open)}
              aria-label="Reading light"
              aria-haspopup="dialog"
              aria-expanded={lightOpen}
              aria-controls="papink-light-popover"
              onFocus={showChrome}
            >
              <Sun size={16} />
            </button>
            <button
              type="button"
              className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
              onClick={() => setSettingsOpen(true)}
              aria-label="Reading settings"
              onFocus={showChrome}
            >
              <Type size={17} />
            </button>
            {fullscreenSupported ? (
              <button
                type="button"
                className={`chrome-btn ${chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}`}
                onClick={handleToggleFullscreen}
                aria-label={
                  isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'
                }
                aria-pressed={isFullscreen}
                onFocus={showChrome}
              >
                {isFullscreen ? (
                  <Minimize2 size={16} />
                ) : (
                  <Maximize2 size={16} />
                )}
              </button>
            ) : null}
          </div>

          <QuickLightPopover
            open={lightOpen}
            onClose={() => setLightOpen(false)}
            triggerRef={lightTriggerRef}
            effectiveWarmth={effectiveWarmth}
            onOpenFullLightSettings={() => setSettingsOpen(true)}
          />
        </div>

        <footer
          aria-label="Reading progress"
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-50 flex flex-col items-center gap-1.5 transition-opacity duration-200 ${
            chromeVisible ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom))' }}
        >
          {bottomBar ? (
            <div
              className={chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'}
            >
              {bottomBar}
            </div>
          ) : null}
          <button
            type="button"
            onClick={cycleFooterMode}
            className={`reader-progress text-[0.6rem] tabular-nums tracking-[0.1em] ${
              chromeVisible ? 'pointer-events-auto' : 'pointer-events-none'
            }`}
            style={{ color: 'var(--ink-soft)' }}
            title="Tap to switch between %, chapter time, and book time"
          >
            {footerLabel}
          </button>
        </footer>

        <div className="progress-rail" aria-hidden="true">
          <div
            className="progress-fill"
            style={{
              width: `${Math.min(100, Math.max(0, progress * 100))}%`,
            }}
          />
        </div>
      </div>

      <FrontlightHud visible={hudVisible} percent={brightnessPct} />

      <OnboardingDialog
        open={!settings.onboarded}
        onClose={() => {
          setOnboarded(true)
          setChrome(true)
        }}
      />

      <SettingsSheet
        open={settingsOpen}
        onClose={() => {
          setSettingsOpen(false)
          setChrome(true)
        }}
      />

      {toc && onSelectToc ? (
        <TocSheet
          open={tocOpen}
          onClose={() => {
            setTocOpen(false)
            setChrome(true)
          }}
          items={toc}
          active={activeSection}
          title={book.title}
          onSelect={(entry) => {
            setTocOpen(false)
            setChrome(true)
            onSelectToc(entry)
          }}
        />
      ) : null}

      {onJumpLocation ? (
        <NotebookSheet
          open={notebookOpen}
          onClose={() => {
            setNotebookOpen(false)
            setChrome(true)
          }}
          book={book}
          sectionTitles={sectionTitles}
          onJumpLocation={(loc, quote) => {
            setNotebookOpen(false)
            setChrome(true)
            onJumpLocation(loc, quote)
          }}
        />
      ) : null}

      {onSearch && onSelectSearchHit ? (
        <SearchSheet
          open={searchOpen}
          onClose={() => {
            setSearchOpen(false)
            setChrome(true)
          }}
          onSearch={onSearch}
          onSelectHit={(hit) => {
            setSearchOpen(false)
            setChrome(true)
            onSelectSearchHit(hit)
          }}
        />
      ) : null}
    </div>
  )
}
