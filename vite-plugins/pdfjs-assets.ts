import { createReadStream, cpSync, existsSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

/**
 * pdf.js loads CMaps and the standard-14 font substitutes at runtime by name.
 * Vite cannot fingerprint those lookups, so we serve them from their original
 * names in dev and copy them verbatim into the build.
 */
export function pdfjsAssets(): Plugin {
  let root = process.cwd()

  const serve = (
    req: IncomingMessage,
    res: ServerResponse,
    next: () => void,
  ) => {
    const pathname = (req.url ?? '').split('?')[0]
    const match = /^\/pdfjs\/(cmaps|standard_fonts)\/([\w.-]+)$/.exec(pathname)
    if (!match) return next()

    const [, dir, file] = match
    const source = resolve(root, 'node_modules/pdfjs-dist', dir, file)
    if (!existsSync(source)) {
      res.statusCode = 404
      res.end()
      return
    }

    const type = file.endsWith('.ttf')
      ? 'font/ttf'
      : file.endsWith('.bcmap') || file.endsWith('.pfb')
        ? 'application/octet-stream'
        : 'text/plain; charset=utf-8'
    res.setHeader('Content-Type', type)
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable')
    createReadStream(source).pipe(res)
  }

  return {
    name: 'papink-pdfjs-assets',
    configResolved(config) {
      root = config.root
    },
    configureServer(server) {
      server.middlewares.use(serve)
    },
    writeBundle(options) {
      const out = options.dir ?? resolve(root, 'dist')
      for (const dir of ['cmaps', 'standard_fonts']) {
        cpSync(
          resolve(root, 'node_modules/pdfjs-dist', dir),
          resolve(out, 'pdfjs', dir),
          { recursive: true },
        )
      }
    },
  }
}
