let cached: string | null = null

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeGrid(size: number, rand: () => number): Float32Array {
  const g = new Float32Array(size * size)
  for (let i = 0; i < g.length; i++) g[i] = rand()
  return g
}

/** Bilinear value noise with wrapping, so the tile is seamless. */
function sampleGrid(
  grid: Float32Array,
  size: number,
  x: number,
  y: number,
): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const x1 = (x0 + 1) % size
  const y1 = (y0 + 1) % size
  const tx = x - x0
  const ty = y - y0
  const sx = tx * tx * (3 - 2 * tx)
  const sy = ty * ty * (3 - 2 * ty)
  const a = grid[y0 * size + x0]
  const b = grid[y0 * size + x1]
  const c = grid[y1 * size + x0]
  const d = grid[y1 * size + x1]
  const top = a + (b - a) * sx
  const bottom = c + (d - c) * sx
  return top + (bottom - top) * sy
}

/**
 * A seamless, transparent PNG of paper grain. Three frequencies — fibre
 * clumps, tooth, and a fine dither — read as paper rather than digital noise.
 */
export function generatePaperNoise(size = 256): string {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx) return ''

  const img = ctx.createImageData(size, size)
  const rand = mulberry32(0x9e3779b9)
  const coarse = makeGrid(22, rand)
  const medium = makeGrid(60, rand)
  const fine = makeGrid(size, rand)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const c = sampleGrid(coarse, 22, (x / size) * 22, (y / size) * 22)
      const m = sampleGrid(medium, 60, (x / size) * 60, (y / size) * 60)
      const f = sampleGrid(fine, size, x, y)
      // Keep most of the energy in the fine fibres; the low frequencies only
      // give the sheet a faint unevenness rather than a cloudy wash.
      const n = c * 0.2 + m * 0.4 + f * 0.4
      const speck = Math.max(0, 0.58 - n)
      const alpha = Math.min(
        0.11,
        speck ** 1.85 * 0.8 + (f < 0.055 ? 0.03 : 0),
      )
      const i = (y * size + x) * 4
      img.data[i] = 0
      img.data[i + 1] = 0
      img.data[i + 2] = 0
      img.data[i + 3] = Math.round(alpha * 255)
    }
  }

  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL('image/png')
}

export function getPaperNoise(): string {
  if (!cached) cached = generatePaperNoise()
  return cached
}
