import type { CSSProperties } from 'react'
import type { FontId, PaperId, ReaderSettings } from '../types'
import { resolvePaperSurface, type ResolvedPaperSurface } from './lighting'

export interface PaperPreset {
  id: PaperId
  name: string
  paper: string
  ink: string
  desk: string
  night: boolean
}

export const PAPERS: Record<PaperId, PaperPreset> = {
  carta: {
    id: 'carta',
    name: 'Carta',
    paper: '#E8E6E0',
    ink: '#23231F',
    desk: '#23221F',
    night: false,
  },
  cream: {
    id: 'cream',
    name: 'Cream',
    paper: '#F2ECDF',
    ink: '#2A241B',
    desk: '#26221B',
    night: false,
  },
  kraft: {
    id: 'kraft',
    name: 'Kraft',
    paper: '#E4D6BD',
    ink: '#2E2416',
    desk: '#241F18',
    night: false,
  },
  sage: {
    id: 'sage',
    name: 'Sage',
    paper: '#E3E6DC',
    ink: '#1F241D',
    desk: '#1F231E',
    night: false,
  },
  night: {
    id: 'night',
    name: 'Night',
    paper: '#17181A',
    ink: '#C7C3B8',
    desk: '#0B0B0C',
    night: true,
  },
}

export const PAPER_ORDER: PaperId[] = [
  'carta',
  'cream',
  'kraft',
  'sage',
  'night',
]

export const FONT_OPTIONS: { id: FontId; label: string; stack: string }[] = [
  {
    id: 'literata',
    label: 'Literata',
    stack: '"Literata Variable", Georgia, serif',
  },
  {
    id: 'newsreader',
    label: 'Newsreader',
    stack: '"Newsreader Variable", Georgia, serif',
  },
  {
    id: 'system',
    label: 'System',
    stack: 'ui-serif, Georgia, "Times New Roman", serif',
  },
]

function fontStack(font: FontId): string {
  return FONT_OPTIONS.find((f) => f.id === font)?.stack ?? FONT_OPTIONS[0].stack
}

export function buildTheme(
  settings: ReaderSettings,
  noise: string,
  resolved?: ResolvedPaperSurface,
): CSSProperties {
  const surface =
    resolved ??
    resolvePaperSurface({
      paper: settings.paper,
      brightness: settings.brightness,
      warmth: settings.warmth,
      contrast: settings.contrast,
      grain: settings.grain,
      vignette: settings.vignette,
      inkBleed: settings.inkBleed,
    })

  return {
    ...surface.vars,
    '--paper-noise': `url("${noise}")`,
    '--reader-font-size': `${settings.fontSize}px`,
    '--reader-line-height': String(settings.lineHeight),
    '--measure': `${settings.measure}rem`,
    '--font-read': fontStack(settings.font),
  } as CSSProperties
}
