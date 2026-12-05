import type { AutoWarmthSchedule, PaperId } from '../types'

export interface PaperOpticalSpec {
  id: PaperId
  mode: 'light' | 'night'
  /** Substrate hex at 0% frontlight (ambient unlit reflectance) */
  unlitPaper: string
  /** Substrate hex at 100% neutral frontlight */
  litPaper: string
  /** Primary pigment ink hex at baseline contrast (1.0) */
  baseInk: string
  /** Lit ink hex (used in night mode where text reflects frontlight) */
  litInk?: string
  /** Desk / surrounding chrome backdrop */
  deskUnlit: string
  deskLit: string
  /** Base grain strength multiplier */
  grainBase: number
}

export const PAPER_OPTICS: Record<PaperId, PaperOpticalSpec> = {
  carta: {
    id: 'carta',
    mode: 'light',
    unlitPaper: '#90918c',
    litPaper: '#f4f2eb',
    baseInk: '#171715',
    deskUnlit: '#6e6f6b',
    deskLit: '#d8d5cc',
    grainBase: 0.045,
  },
  cream: {
    id: 'cream',
    mode: 'light',
    unlitPaper: '#968f82',
    litPaper: '#f6eedc',
    baseInk: '#1e1a16',
    deskUnlit: '#746e63',
    deskLit: '#dcd2be',
    grainBase: 0.055,
  },
  kraft: {
    id: 'kraft',
    mode: 'light',
    unlitPaper: '#877865',
    litPaper: '#e3d2b8',
    baseInk: '#211912',
    deskUnlit: '#665a4b',
    deskLit: '#c7b59a',
    grainBase: 0.075,
  },
  sage: {
    id: 'sage',
    mode: 'light',
    unlitPaper: '#838c84',
    litPaper: '#e3ece4',
    baseInk: '#161d17',
    deskUnlit: '#646c65',
    deskLit: '#c6d1c8',
    grainBase: 0.048,
  },
  night: {
    id: 'night',
    mode: 'night',
    unlitPaper: '#0f1012',
    litPaper: '#1c1e21',
    baseInk: '#8e8c86',
    litInk: '#e6e3dc',
    deskUnlit: '#08090a',
    deskLit: '#121316',
    grainBase: 0.032,
  },
}

export interface LightingInput {
  paper: PaperId
  /** Frontlight intensity: 0..1 */
  brightness: number
  /** Effective amber LED level (post-autoWarmth): 0..1 */
  warmth: number
  /** Ink density multiplier: 0.8..1.25 (default 1.0) */
  contrast: number
  /** User-configured paper grain multiplier: 0..1 */
  grain?: number
  /** User-configured bezel vignette multiplier: 0..1 */
  vignette?: number
  /** User-configured ink bleed multiplier: 0..1 */
  inkBleed?: number
}

export interface ResolvedPaperSurface {
  isNight: boolean
  paperHex: string
  contrastRatio: number
  vars: Record<`--${string}`, string>
  pdf: {
    blendMode: 'multiply' | 'lighten'
    filter: string
  }
}

type RGB = [number, number, number]

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smoothstep = (t: number) => {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}

function hexToLinear(hex: string): RGB {
  const n = Number.parseInt(hex.slice(1), 16)
  const srgb: RGB = [
    ((n >> 16) & 255) / 255,
    ((n >> 8) & 255) / 255,
    (n & 255) / 255,
  ]
  return srgb.map((c) =>
    c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4),
  ) as RGB
}

function linearToHex(rgb: RGB): string {
  const hex = rgb
    .map((c) => {
      const clamped = clamp(c)
      const s =
        clamped <= 0.0031308
          ? 12.92 * clamped
          : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055
      return Math.round(clamp(s) * 255)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')
  return `#${hex}`
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}

function luminance(rgb: RGB): number {
  return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]
}

function wcagContrast(a: RGB, b: RGB): number {
  const l1 = luminance(a)
  const l2 = luminance(b)
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)
}

/** Applies 2400K amber LED spectral attenuation in linear light. */
function applyAmberLed(rgb: RGB, strength: number): RGB {
  const s = clamp(strength)
  return [
    clamp(rgb[0] * (1 + 0.03 * s)),
    clamp(rgb[1] * (1 - 0.13 * s)),
    clamp(rgb[2] * (1 - 0.34 * s)),
  ]
}

function scaleRgb(rgb: RGB, factor: number): RGB {
  return [
    clamp(rgb[0] * factor),
    clamp(rgb[1] * factor),
    clamp(rgb[2] * factor),
  ]
}

export function resolvePaperSurface(
  input: LightingInput,
): ResolvedPaperSurface {
  const spec = PAPER_OPTICS[input.paper]
  const b = clamp(input.brightness)
  const w = clamp(input.warmth)
  const c = clamp(input.contrast, 0.8, 1.25)

  // Perceptual frontlight intensity (fine control at low percentages)
  const bEff = Math.pow(b, 0.78)
  // Warmth retains a 42% residual floor on emissive displays at low frontlight
  const wSubstrate = w * (0.42 + 0.58 * bEff)
  const cDelta = c - 1.0

  const unlitPaperLin = hexToLinear(spec.unlitPaper)
  const litPaperLin = hexToLinear(spec.litPaper)
  const deskLin = lerpRgb(
    hexToLinear(spec.deskUnlit),
    hexToLinear(spec.deskLit),
    bEff,
  )

  let paperLin: RGB
  let inkLin: RGB
  let inkSoftLin: RGB
  let deskFinalLin: RGB

  if (spec.mode === 'light') {
    const neutralPaper = lerpRgb(unlitPaperLin, litPaperLin, bEff)
    paperLin = applyAmberLed(neutralPaper, wSubstrate)
    deskFinalLin = applyAmberLed(deskLin, wSubstrate * 0.65)

    const baseInkLin = hexToLinear(spec.baseInk)
    const inkFactor = clamp(1 - cDelta * 1.4 - (1 - bEff) * 0.25, 0.35, 1.85)
    inkLin = scaleRgb(baseInkLin, inkFactor)

    if (wcagContrast(paperLin, inkLin) < 5.6) {
      inkLin = scaleRgb(inkLin, 0.55)
    }

    inkSoftLin = lerpRgb(
      paperLin,
      inkLin,
      clamp(0.56 + cDelta * 0.28, 0.42, 0.72),
    )
  } else {
    paperLin = lerpRgb(unlitPaperLin, litPaperLin, bEff * 0.85)
    if (cDelta > 0) {
      paperLin = scaleRgb(paperLin, 1 - cDelta * 0.55)
    }
    deskFinalLin = deskLin

    const baseNightInk = lerpRgb(
      hexToLinear(spec.baseInk),
      hexToLinear(spec.litInk ?? '#e6e3dc'),
      bEff,
    )
    const contrastedNightInk = scaleRgb(
      baseNightInk,
      clamp(1 + cDelta * 0.85, 0.75, 1.3),
    )
    inkLin = applyAmberLed(contrastedNightInk, w * (0.5 + 0.5 * bEff))

    if (wcagContrast(paperLin, inkLin) < 5.2) {
      inkLin = scaleRgb(inkLin, 1.25)
    }

    inkSoftLin = lerpRgb(
      paperLin,
      inkLin,
      clamp(0.62 + cDelta * 0.2, 0.48, 0.78),
    )
  }

  const coolLed: RGB = [0.95, 0.97, 1.0]
  const amberLed: RGB = [1.0, 0.68, 0.32]
  const ledColor = linearToHex(lerpRgb(coolLed, amberLed, w))

  const edgeOpacity =
    spec.mode === 'light'
      ? clamp(bEff * 0.16, 0, 0.16)
      : clamp(bEff * 0.065, 0, 0.065)

  const amberGlowOpacity =
    spec.mode === 'light'
      ? clamp(w * (0.04 + bEff * 0.14), 0, 0.18)
      : clamp(w * (0.02 + bEff * 0.05), 0, 0.07)

  const bleedScale = clamp(input.inkBleed ?? 0.25)
  const inkBleedPx = clamp(bleedScale * 0.45 + Math.max(0, cDelta) * 0.5, 0, 0.55)
  const inkBleedAlpha =
    (spec.mode === 'light' ? 0.14 + Math.max(0, cDelta) * 0.25 : 0.08) *
    (0.4 + bleedScale * 0.8)

  const vignetteUser = clamp(input.vignette ?? 0.5)
  const vignetteStrength =
    spec.mode === 'light'
      ? clamp((0.22 - bEff * 0.11) * (0.3 + vignetteUser * 1.4), 0, 0.35)
      : clamp((0.34 - bEff * 0.08) * (0.3 + vignetteUser * 1.4), 0, 0.48)

  const grainUser = clamp(input.grain ?? 0.55)
  const grainOpacity = clamp(
    spec.grainBase * (0.85 + bEff * 0.35) * (grainUser / 0.55),
    0,
    0.16,
  )

  const pdf =
    spec.mode === 'light'
      ? {
          blendMode: 'multiply' as const,
          filter: `contrast(${(1 + cDelta * 0.72).toFixed(3)}) brightness(${(
            0.96 +
            bEff * 0.05
          ).toFixed(3)})`,
        }
      : {
          blendMode: 'lighten' as const,
          filter: `invert(0.91) hue-rotate(180deg) brightness(${(
            0.68 +
            bEff * 0.34
          ).toFixed(3)}) contrast(${(0.95 + cDelta * 0.55).toFixed(3)}) sepia(${(
            w * 0.38
          ).toFixed(3)})`,
        }

  const paperHex = linearToHex(paperLin)

  return {
    isNight: spec.mode === 'night',
    paperHex,
    contrastRatio: Number(wcagContrast(paperLin, inkLin).toFixed(2)),
    pdf,
    vars: {
      '--paper': paperHex,
      '--ink': linearToHex(inkLin),
      '--ink-soft': linearToHex(inkSoftLin),
      '--desk': linearToHex(deskFinalLin),
      '--warmth': w.toFixed(3),
      '--frontlight': bEff.toFixed(3),
      '--dim': '0',
      '--grain': grainOpacity.toFixed(3),
      '--vignette': vignetteStrength.toFixed(3),
      '--ink-bleed': `0 0 ${inkBleedPx.toFixed(2)}px color-mix(in srgb, var(--ink) ${Math.round(
        inkBleedAlpha * 100,
      )}%, transparent)`,
      '--fl-led-color': ledColor,
      '--fl-edge-opacity': edgeOpacity.toFixed(3),
      '--fl-amber-opacity': amberGlowOpacity.toFixed(3),
      '--pdf-filter': pdf.filter,
      '--pdf-blend': pdf.blendMode,
    },
  }
}

export const DEFAULT_AUTO_WARMTH_SCHEDULE: AutoWarmthSchedule = {
  sunriseMin: 390,
  dayStartMin: 480,
  sunsetStartMin: 1050,
  bedtimeMin: 1290,
  dayWarmth: 0.08,
  nightWarmth: 0.86,
}

/**
 * Continuous minute-level circadian warmth curve (C1-smooth via cubic Hermite).
 */
export function autoLightingCurve(
  date: Date,
  schedule: AutoWarmthSchedule = DEFAULT_AUTO_WARMTH_SCHEDULE,
): number {
  const m = date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60
  const {
    sunriseMin,
    dayStartMin,
    sunsetStartMin,
    bedtimeMin,
    dayWarmth,
    nightWarmth,
  } = schedule

  if (m >= sunriseMin && m < dayStartMin) {
    const t = (m - sunriseMin) / Math.max(1, dayStartMin - sunriseMin)
    return lerp(nightWarmth, dayWarmth, smoothstep(t))
  }

  if (m >= dayStartMin && m < sunsetStartMin) {
    return dayWarmth
  }

  if (m >= sunsetStartMin && m < bedtimeMin) {
    const t = (m - sunsetStartMin) / Math.max(1, bedtimeMin - sunsetStartMin)
    return lerp(dayWarmth, nightWarmth, smoothstep(t))
  }

  return nightWarmth
}
