export interface Rgb {
  r: number
  g: number
  b: number
}

export function hexToRgb(hex: string): Rgb {
  const h = hex.trim().replace('#', '')
  const s = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = Number.parseInt(s, 16)
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 }
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const to = (v: number) =>
    Math.round(Math.min(255, Math.max(0, v)))
      .toString(16)
      .padStart(2, '0')
  return `#${to(r)}${to(g)}${to(b)}`
}

export function mixHex(a: string, b: string, t: number): string {
  const x = hexToRgb(a)
  const y = hexToRgb(b)
  const k = Math.min(1, Math.max(0, t))
  return rgbToHex({
    r: x.r + (y.r - x.r) * k,
    g: x.g + (y.g - x.g) * k,
    b: x.b + (y.b - x.b) * k,
  })
}

function channel(v: number): number {
  const s = v / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

export function luminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex)
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)
}

export function contrastRatio(a: string, b: string): number {
  const la = luminance(a)
  const lb = luminance(b)
  const hi = Math.max(la, lb)
  const lo = Math.min(la, lb)
  return (hi + 0.05) / (lo + 0.05)
}

/**
 * Nudges the ink toward black (day) or white (night) as contrast rises, and
 * toward the paper as it falls. Keeps the preset's warmth rather than snapping
 * to pure black/white.
 */
export function resolveInk(
  paper: string,
  ink: string,
  contrast: number,
  night: boolean,
): string {
  const c = Math.min(1.35, Math.max(0.7, contrast))
  if (c >= 1) {
    return mixHex(ink, night ? '#ffffff' : '#000000', (c - 1) * 0.62)
  }
  return mixHex(ink, paper, (1 - c) * 0.72)
}

export function softInk(paper: string, ink: string, amount = 0.45): string {
  return mixHex(ink, paper, amount)
}
