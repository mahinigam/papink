import { useEffect, useRef, type RefObject } from 'react'
import { Lamp, Moon, SlidersHorizontal, Sparkles, Sun } from 'lucide-react'
import { useSettings } from '../store/settings'
import type { LightingPresetId } from '../types'

interface QuickLightPopoverProps {
  open: boolean
  onClose: () => void
  triggerRef: RefObject<HTMLButtonElement | null>
  effectiveWarmth: number
  onOpenFullLightSettings: () => void
}

const PRESET_META: Array<{
  id: LightingPresetId
  label: string
  Icon: typeof Sun
}> = [
  { id: 'daylight', label: 'Daylight', Icon: Sun },
  { id: 'lamp', label: 'Lamp', Icon: Lamp },
  { id: 'bedtime', label: 'Bedtime', Icon: Moon },
]

export function QuickLightPopover({
  open,
  onClose,
  triggerRef,
  effectiveWarmth,
  onOpenFullLightSettings,
}: QuickLightPopoverProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  const brightness = useSettings((s) => s.brightness)
  const autoWarmth = useSettings((s) => s.autoWarmth)
  const activePreset = useSettings((s) => s.activeLightingPreset)
  const bedtimeUsesNightPaper = useSettings((s) => s.bedtimeUsesNightPaper)

  const setBrightness = useSettings((s) => s.setBrightness)
  const setWarmth = useSettings((s) => s.setWarmth)
  const setAutoWarmth = useSettings((s) => s.setAutoWarmth)
  const setBedtimeUsesNightPaper = useSettings((s) => s.setBedtimeUsesNightPaper)
  const applyLightingPreset = useSettings((s) => s.applyLightingPreset)

  useEffect(() => {
    if (!open) return

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        onClose()
        triggerRef.current?.focus()
      }
    }

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (
        panelRef.current?.contains(target) ||
        triggerRef.current?.contains(target)
      ) {
        return
      }
      e.stopPropagation()
      onClose()
    }

    panelRef.current?.focus()

    document.addEventListener('keydown', onKeyDown, true)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown, true)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open, onClose, triggerRef])

  if (!open) return null

  const brightnessPct = Math.round(brightness * 100)
  const warmthPct = Math.round(effectiveWarmth * 100)

  return (
    <div
      id="papink-light-popover"
      ref={panelRef}
      role="dialog"
      aria-label="Reading light"
      tabIndex={-1}
      data-no-gesture="true"
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      className={[
        'pointer-events-auto absolute right-3 top-14 z-50 w-72 rounded-2xl p-4 outline-none',
        'border border-[color-mix(in_srgb,var(--ink)_14%,transparent)]',
        'bg-[var(--paper)] text-[var(--ink)]',
        'shadow-[0_14px_38px_rgba(0,0,0,0.22)]',
      ].join(' ')}
    >
      <div
        className="grid grid-cols-3 gap-1.5"
        role="group"
        aria-label="Lighting presets"
      >
        {PRESET_META.map(({ id, label, Icon }) => {
          const active = activePreset === id
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => applyLightingPreset(id)}
              className={[
                'flex flex-col items-center gap-1 rounded-xl px-2 py-2 text-xs font-medium transition-colors',
                active
                  ? 'bg-[var(--ink)] text-[var(--paper)]'
                  : 'bg-[color-mix(in_srgb,var(--ink)_7%,transparent)] text-[var(--ink)] hover:bg-[color-mix(in_srgb,var(--ink)_12%,transparent)]',
              ].join(' ')}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="papink-frontlight-slider" className="font-medium">
            Frontlight
          </label>
          <span className="font-mono text-[var(--ink-soft)] tabular-nums">
            {brightnessPct}%
          </span>
        </div>
        <input
          id="papink-frontlight-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={brightnessPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={brightnessPct}
          aria-valuetext={`${brightnessPct} percent frontlight`}
          onChange={(e) => setBrightness(Number(e.target.value) / 100)}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-[color-mix(in_srgb,var(--ink)_16%,transparent)] accent-[var(--ink)]"
        />
      </div>

      <div className="mt-4 space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <label htmlFor="papink-warmth-slider" className="font-medium">
            Warmth
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-pressed={autoWarmth}
              onClick={() => setAutoWarmth(!autoWarmth)}
              className={[
                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium transition-colors',
                autoWarmth
                  ? 'bg-[var(--ink)] text-[var(--paper)]'
                  : 'bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] text-[var(--ink-soft)]',
              ].join(' ')}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Auto
            </button>
            <span className="font-mono text-[var(--ink-soft)] tabular-nums">
              {warmthPct}%
            </span>
          </div>
        </div>
        <input
          id="papink-warmth-slider"
          type="range"
          min={0}
          max={100}
          step={1}
          value={warmthPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={warmthPct}
          aria-valuetext={
            autoWarmth
              ? `${warmthPct} percent warmth, automatic`
              : `${warmthPct} percent warmth`
          }
          onChange={(e) => setWarmth(Number(e.target.value) / 100)}
          style={{
            background:
              'linear-gradient(to right, rgba(215,226,242,0.55), rgba(246,184,96,0.85))',
          }}
          className="h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[var(--ink)]"
        />
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-[color-mix(in_srgb,var(--ink)_10%,transparent)] pt-3 text-xs">
        <label className="flex cursor-pointer items-center gap-2 text-[var(--ink-soft)]">
          <input
            type="checkbox"
            checked={bedtimeUsesNightPaper}
            onChange={(e) => setBedtimeUsesNightPaper(e.target.checked)}
            className="h-3.5 w-3.5 rounded accent-[var(--ink)]"
          />
          <span>Bedtime uses Night</span>
        </label>

        <button
          type="button"
          onClick={() => {
            onClose()
            onOpenFullLightSettings()
          }}
          className="inline-flex items-center gap-1 font-medium text-[var(--ink)] hover:underline"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Contrast</span>
        </button>
      </div>
    </div>
  )
}
