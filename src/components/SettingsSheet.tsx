import { useId, type ReactNode } from 'react'
import { RotateCcw, X } from 'lucide-react'
import { FONT_OPTIONS, PAPER_ORDER, PAPERS } from '../lib/papers'
import { useSettings } from '../store/settings'
import { useToasts } from '../store/toast'
import { Sheet } from './Sheet'

export function SettingsSheet({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const settings = useSettings()
  const push = useToasts((state) => state.push)
  const titleId = useId()

  return (
    <Sheet open={open} onClose={onClose} side="right" labelledBy={titleId}>
      <header
        className="flex items-center justify-between border-b px-5 py-4"
        style={{
          borderColor: 'color-mix(in srgb, var(--ink) 10%, transparent)',
        }}
      >
        <div>
          <h2 id={titleId} className="font-reading text-lg leading-none">
            Reading
          </h2>
          <p
            className="mt-1 text-[0.62rem] uppercase tracking-[0.18em]"
            style={{ color: 'var(--ink-soft)' }}
          >
            Paper &amp; ink
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="chrome-btn"
          aria-label="Close settings"
        >
          <X size={17} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5">
        <Section title="Paper">
          <div className="flex items-center gap-2.5">
            {PAPER_ORDER.map((id) => (
              <button
                key={id}
                type="button"
                className="paper-swatch"
                data-active={settings.paper === id}
                style={{ background: PAPERS[id].paper }}
                aria-label={PAPERS[id].name}
                aria-pressed={settings.paper === id}
                onClick={() => settings.set('paper', id)}
              >
                <span className="sr-only">{PAPERS[id].name}</span>
              </button>
            ))}
            <span
              className="ml-1 text-xs"
              style={{ color: 'var(--ink-soft)' }}
            >
              {PAPERS[settings.paper].name}
            </span>
          </div>
        </Section>

        <Section title="Type">
          <div
            className="mb-4 grid grid-cols-3 gap-1 rounded-xl p-1"
            style={{
              background: 'color-mix(in srgb, var(--ink) 6%, transparent)',
            }}
          >
            {FONT_OPTIONS.map((font) => (
              <button
                key={font.id}
                type="button"
                aria-pressed={settings.font === font.id}
                onClick={() => settings.set('font', font.id)}
                className="rounded-lg px-2 py-1.5 text-[0.72rem] transition-colors"
                style={
                  settings.font === font.id
                    ? {
                        background: 'var(--paper)',
                        boxShadow: '0 1px 2px rgba(0,0,0,.12)',
                      }
                    : { color: 'var(--ink-soft)' }
                }
              >
                {font.label}
              </button>
            ))}
          </div>
          <Slider
            label="Size"
            value={settings.fontSize}
            min={15}
            max={28}
            step={0.5}
            suffix="px"
            onChange={(value) => settings.set('fontSize', value)}
          />
          <Slider
            label="Line height"
            value={settings.lineHeight}
            min={1.35}
            max={2.1}
            step={0.05}
            onChange={(value) => settings.set('lineHeight', value)}
          />
          <Slider
            label="Page width"
            value={settings.measure}
            min={26}
            max={46}
            step={1}
            suffix="rem"
            onChange={(value) => settings.set('measure', value)}
          />
          <Toggle
            label="Justify text"
            hint="Even edges, with hyphenation"
            checked={settings.justify}
            onChange={(value) => settings.set('justify', value)}
          />
          <Toggle
            label="Anchor reading"
            hint="Highlight leading letters for faster scanning"
            checked={settings.bionic}
            onChange={(value) => settings.set('bionic', value)}
          />
          <div className="mt-3">
            <div className="mb-1.5 text-xs">Layout</div>
            <div
              className="grid grid-cols-2 gap-1 rounded-xl p-1"
              style={{
                background: 'color-mix(in srgb, var(--ink) 6%, transparent)',
              }}
            >
              {(
                [
                  { id: 'scroll', label: 'Scroll' },
                  { id: 'paginated', label: 'Paginated' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  aria-pressed={settings.readingMode === mode.id}
                  onClick={() => settings.set('readingMode', mode.id)}
                  className="rounded-lg px-2 py-1.5 text-[0.72rem] transition-colors"
                  style={
                    settings.readingMode === mode.id
                      ? {
                          background: 'var(--paper)',
                          boxShadow: '0 1px 2px rgba(0,0,0,.12)',
                        }
                      : { color: 'var(--ink-soft)' }
                  }
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>
        </Section>

        <Section title="Light">
          <Slider
            label="Frontlight"
            value={settings.brightness}
            min={0}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => settings.setBrightness(value)}
          />
          <Slider
            label="Warmth"
            value={settings.warmth}
            min={0}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => settings.setWarmth(value)}
            disabled={settings.autoWarmth}
          />
          <Slider
            label="Contrast"
            value={settings.contrast}
            min={0.8}
            max={1.25}
            step={0.01}
            format={(value) => value.toFixed(2)}
            onChange={(value) => settings.setContrast(value)}
          />
          <Toggle
            label="Follow the evening"
            hint="Smooth circadian warmth from sunset to dawn"
            checked={settings.autoWarmth}
            onChange={(value) => settings.setAutoWarmth(value)}
          />
        </Section>

        <Section title="Texture">
          <Slider
            label="Grain"
            value={settings.grain}
            min={0}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => settings.set('grain', value)}
          />
          <Slider
            label="Vignette"
            value={settings.vignette}
            min={0}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => settings.set('vignette', value)}
          />
          <Slider
            label="Ink bleed"
            value={settings.inkBleed}
            min={0}
            max={1}
            step={0.01}
            format={(value) => `${Math.round(value * 100)}%`}
            onChange={(value) => settings.set('inkBleed', value)}
          />
          <Toggle
            label="E-ink refresh"
            hint="A brief dim on page turns"
            checked={settings.refresh}
            onChange={(value) => settings.set('refresh', value)}
          />
        </Section>

        <Section title="Reading">
          <Toggle
            label="Edge brightness swipe"
            hint="Slide along the left edge to dim or brighten"
            checked={settings.edgeBrightnessGesture}
            onChange={(value) => settings.setEdgeBrightnessGesture(value)}
          />
          <Toggle
            label="Focus ruler"
            hint="Dim surrounding lines to keep your place"
            checked={settings.focusRuler}
            onChange={(value) => settings.set('focusRuler', value)}
          />
          <Toggle
            label="Keep screen awake"
            hint="While a book is open"
            checked={settings.wakeLock}
            onChange={(value) => settings.set('wakeLock', value)}
          />
        </Section>

        <button
          type="button"
          onClick={() => {
            settings.reset()
            push('Reading settings reset.')
          }}
          className="mt-1 flex w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors"
          style={{
            borderColor: 'color-mix(in srgb, var(--ink) 14%, transparent)',
            color: 'var(--ink-soft)',
          }}
        >
          <RotateCcw size={13} /> Reset to defaults
        </button>
      </div>
    </Sheet>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-6">
      <h3
        className="mb-3 text-[0.62rem] font-medium uppercase tracking-[0.2em]"
        style={{ color: 'var(--ink-soft)' }}
      >
        {title}
      </h3>
      {children}
    </section>
  )
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  suffix,
  format,
  onChange,
  disabled,
}: {
  label: string
  value: number
  min: number
  max: number
  step: number
  suffix?: string
  format?: (value: number) => string
  onChange: (value: number) => void
  disabled?: boolean
}) {
  const id = useId()
  return (
    <div className="mb-3.5">
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[0.78rem]">
          {label}
        </label>
        <span
          className="text-[0.68rem] tabular-nums"
          style={{ color: 'var(--ink-soft)' }}
        >
          {format ? format(value) : `${value}${suffix ?? ''}`}
        </span>
      </div>
      <input
        id={id}
        type="range"
        className="paper-range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(Number.parseFloat(event.target.value))}
      />
    </div>
  )
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string
  hint?: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  const id = useId()
  return (
    <div className="mb-3.5 flex items-center justify-between gap-4">
      <div>
        <div id={id} className="text-[0.78rem]">
          {label}
        </div>
        {hint ? (
          <div
            className="mt-0.5 text-[0.64rem]"
            style={{ color: 'var(--ink-soft)' }}
          >
            {hint}
          </div>
        ) : null}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        className="switch"
        data-on={checked}
        onClick={() => onChange(!checked)}
      />
    </div>
  )
}
