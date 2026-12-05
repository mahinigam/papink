export type BookFormat = 'epub' | 'pdf'

export type BookLocation =
  | { type: 'epub'; section: number; ratio: number }
  | { type: 'pdf'; page: number }

export interface BookMeta {
  id: string
  title: string
  author?: string
  format: BookFormat
  size: number
  addedAt: number
  cover?: string
  location?: BookLocation
  percent: number
  pageCount?: number
}

export interface BookFile {
  id: string
  blob: Blob
}

export type PaperId = 'carta' | 'cream' | 'kraft' | 'sage' | 'night'

export type FontId = 'literata' | 'newsreader' | 'system'

export type ReadingMode = 'scroll' | 'paginated'

export type FooterMode = 'percent' | 'chapterTime' | 'bookTime'

export type HighlightColor = 'amber' | 'sage' | 'rose' | 'ink'

export type LightingPresetId = 'daylight' | 'lamp' | 'bedtime'

export interface AutoWarmthSchedule {
  sunriseMin: number
  dayStartMin: number
  sunsetStartMin: number
  bedtimeMin: number
  dayWarmth: number
  nightWarmth: number
}

export interface Annotation {
  id: string
  bookId: string
  section: number
  quote: string
  prefix: string
  suffix: string
  color: HighlightColor
  note?: string
  createdAt: number
}

export interface Bookmark {
  id: string
  bookId: string
  location: BookLocation
  label: string
  createdAt: number
}

export interface ReaderSettings {
  paper: PaperId
  lastLightPaper: Exclude<PaperId, 'night'>
  font: FontId
  fontSize: number
  lineHeight: number
  measure: number
  justify: boolean
  readingMode: ReadingMode
  footerMode: FooterMode
  warmth: number
  brightness: number
  contrast: number
  grain: number
  vignette: number
  inkBleed: number
  autoWarmth: boolean
  autoWarmthSchedule: AutoWarmthSchedule
  bedtimeUsesNightPaper: boolean
  edgeBrightnessGesture: boolean
  activeLightingPreset: LightingPresetId | null
  refresh: boolean
  wakeLock: boolean
  focusRuler: boolean
  bionic: boolean
  onboarded: boolean
}
