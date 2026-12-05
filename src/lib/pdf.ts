import {
  getDocument,
  GlobalWorkerOptions,
  type PDFDocumentProxy,
} from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

GlobalWorkerOptions.workerSrc = workerUrl

export interface PdfMeta {
  title: string
  author?: string
  cover?: string
  numPages: number
}

export interface OpenedPdf {
  doc: PDFDocumentProxy
  destroy: () => Promise<void>
}

export async function openPdf(data: ArrayBuffer): Promise<OpenedPdf> {
  const task = getDocument({
    data: new Uint8Array(data),
    cMapUrl: `${import.meta.env.BASE_URL}pdfjs/cmaps/`,
    cMapPacked: true,
    standardFontDataUrl: `${import.meta.env.BASE_URL}pdfjs/standard_fonts/`,
  })
  const doc = await task.promise
  return { doc, destroy: () => task.destroy() }
}

function clean(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const trimmed = value.replace(/\s+/g, ' ').trim()
  return trimmed || undefined
}

/**
 * Reads title/author and renders a cover thumbnail from page one. Everything
 * happens locally; the file never leaves the device.
 */
export async function readPdfMeta(
  data: ArrayBuffer,
  fallbackTitle: string,
): Promise<PdfMeta> {
  const { doc, destroy } = await openPdf(data)
  try {
    const metadata = await doc.getMetadata().catch(() => null)
    const info = (metadata?.info ?? {}) as { Title?: unknown; Author?: unknown }

    let cover: string | undefined
    try {
      const page = await doc.getPage(1)
      const base = page.getViewport({ scale: 1 })
      const scale = Math.min(1.5, 320 / base.width)
      const viewport = page.getViewport({ scale })
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.ceil(viewport.width))
      canvas.height = Math.max(1, Math.ceil(viewport.height))
      const context = canvas.getContext('2d')
      if (context) {
        context.fillStyle = '#ffffff'
        context.fillRect(0, 0, canvas.width, canvas.height)
        await page.render({ canvas, viewport }).promise
        cover = canvas.toDataURL('image/jpeg', 0.82)
      }
    } catch {
      /* a cover is optional */
    }

    return {
      title: clean(info.Title) ?? fallbackTitle,
      author: clean(info.Author),
      cover,
      numPages: doc.numPages,
    }
  } finally {
    await destroy()
  }
}
