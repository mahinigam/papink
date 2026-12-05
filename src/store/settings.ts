import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { DEFAULT_AUTO_WARMTH_SCHEDULE } from '../lib/lighting'
import type {
  LightingPresetId,
  PaperId,
  ReaderSettings,
} from '../types'

export interface LightingPreset {
  id: LightingPresetId
  label: string
  brightness: number
  warmth: number
  disableAutoWarmth?: boolean
}

export const LIGHTING_PRESETS: Record<LightingPresetId, LightingPreset> = {
  daylight: {
    id: 'daylight',
    label: 'Daylight',
    brightness: 0.25,
    warmth: 0.08,
    disableAutoWarmth: true,
  },
  lamp: {
    id: 'lamp',
    label: 'Lamp',
    brightness: 0.62,
    warmth: 0.38,
    disableAutoWarmth: true,
  },
  bedtime: {
    id: 'bedtime',
    label: 'Bedtime',
    brightness: 0.14,
    warmth: 0.88,
    disableAutoWarmth: true,
  },
}

export const DEFAULT_SETTINGS: ReaderSettings = {
  paper: 'carta',
  lastLightPaper: 'carta',
  font: 'literata',
  fontSize: 19,
  lineHeight: 1.7,
  measure: 34,
  justify: true,
  readingMode: 'paginated',
  footerMode: 'percent',
  warmth: 0.18,
  brightness: 0.86,
  contrast: 1,
  grain: 0.55,
  vignette: 0.5,
  inkBleed: 0.25,
  autoWarmth: true,
  autoWarmthSchedule: DEFAULT_AUTO_WARMTH_SCHEDULE,
  bedtimeUsesNightPaper: false,
  edgeBrightnessGesture: true,
  activeLightingPreset: null,
  refresh: true,
  wakeLock: true,
  focusRuler: false,
  bionic: false,
  onboarded: false,
}

interface SettingsStore extends ReaderSettings {
  set: <K extends keyof ReaderSettings>(key: K, value: ReaderSettings[K]) => void
  setPaper: (paper: PaperId) => void
  setBrightness: (value: number) => void
  setWarmth: (value: number, options?: { fromAuto?: boolean }) => void
  setContrast: (value: number) => void
  setAutoWarmth: (enabled: boolean) => void
  setBedtimeUsesNightPaper: (enabled: boolean) => void
  setEdgeBrightnessGesture: (enabled: boolean) => void
  setOnboarded: (value: boolean) => void
  applyLightingPreset: (presetId: LightingPresetId) => void
  reset: () => void
}

export const useSettings = create<SettingsStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      set: (key, value) =>
        set((state) => {
          const next: Partial<SettingsStore> = {
            [key]: value,
          } as Partial<SettingsStore>
          if (key === 'paper' && value !== 'night') {
            next.lastLightPaper = value as Exclude<PaperId, 'night'>
          }
          if (key === 'brightness' || key === 'warmth') {
            next.activeLightingPreset = null
          }
          if (key === 'warmth') {
            next.autoWarmth = false
          }
          return { ...state, ...next }
        }),
      setPaper: (paper) =>
        set((state) => ({
          paper,
          lastLightPaper: paper !== 'night' ? paper : state.lastLightPaper,
        })),
      setBrightness: (brightness) =>
        set({ brightness, activeLightingPreset: null }),
      setWarmth: (warmth, options) =>
        set((state) => ({
          warmth,
          autoWarmth: options?.fromAuto ? state.autoWarmth : false,
          activeLightingPreset: null,
        })),
      setContrast: (contrast) => set({ contrast }),
      setAutoWarmth: (autoWarmth) =>
        set({ autoWarmth, activeLightingPreset: null }),
      setBedtimeUsesNightPaper: (bedtimeUsesNightPaper) =>
        set({ bedtimeUsesNightPaper }),
      setEdgeBrightnessGesture: (edgeBrightnessGesture) =>
        set({ edgeBrightnessGesture }),
      setOnboarded: (onboarded) => set({ onboarded }),
      applyLightingPreset: (presetId) =>
        set((state) => {
          const preset = LIGHTING_PRESETS[presetId]
          let nextPaper = state.paper
          if (presetId === 'bedtime') {
            nextPaper = state.bedtimeUsesNightPaper
              ? 'night'
              : state.lastLightPaper
          } else if (state.paper === 'night') {
            nextPaper = state.lastLightPaper
          }
          return {
            paper: nextPaper,
            brightness: preset.brightness,
            warmth: preset.warmth,
            autoWarmth: preset.disableAutoWarmth ? false : state.autoWarmth,
            activeLightingPreset: presetId,
          }
        }),
      reset: () => set({ ...DEFAULT_SETTINGS }),
    }),
    {
      name: 'papink.settings.v1',
      version: 2,
      migrate: (persisted: unknown, version: number) => {
        if (!persisted || typeof persisted !== 'object') return persisted
        const data = persisted as Record<string, unknown>
        if (version < 2) {
          const rawContrast =
            typeof data.contrast === 'number' ? data.contrast : 1.0
          const normalizedContrast =
            rawContrast < 0.75
              ? 0.85 + rawContrast * 0.35
              : Math.min(1.25, Math.max(0.8, rawContrast))
          const rawPaper = data.paper as PaperId | undefined
          return {
            ...DEFAULT_SETTINGS,
            ...data,
            contrast: normalizedContrast,
            lastLightPaper:
              rawPaper && rawPaper !== 'night' ? rawPaper : 'carta',
            autoWarmthSchedule: DEFAULT_AUTO_WARMTH_SCHEDULE,
            bedtimeUsesNightPaper: false,
            edgeBrightnessGesture: true,
            activeLightingPreset: null,
          }
        }
        return persisted
      },
    },
  ),
)
