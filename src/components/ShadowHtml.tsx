import { useEffect, useRef } from 'react'
import { applyBionic, applyHighlights, extractQuoteContext } from '../lib/text'
import type { Annotation } from '../types'

const SHADOW_CSS = `
  :host {
    display: block;
    font-family: inherit;
    font-size: inherit;
    line-height: inherit;
    color: inherit;
    font-variant-ligatures: common-ligatures;
    text-rendering: optimizeLegibility;
    text-shadow: var(--ink-bleed, none);
  }

  .content { display: block; }

  p {
    margin: 0;
    text-indent: 1.45em;
    orphans: 2;
    widows: 2;
    text-wrap: pretty;
  }

  p:first-child,
  h1 + p, h2 + p, h3 + p, h4 + p, h5 + p, h6 + p,
  blockquote + p, figure + p, ul + p, ol + p, hr + p,
  table + p, pre + p, div + p {
    text-indent: 0;
  }

  :host([data-justify="true"]) .content p,
  :host([data-justify="true"]) .content li,
  :host([data-justify="true"]) .content dd {
    text-align: justify;
    hyphens: auto;
    -webkit-hyphens: auto;
  }

  h1, h2, h3, h4, h5, h6 {
    margin: 2.1em 0 0.75em;
    font-weight: 600;
    line-height: 1.24;
    letter-spacing: -0.008em;
    text-indent: 0;
    text-wrap: balance;
    break-after: avoid;
  }

  h1 { font-size: 1.62em; margin-top: 1.05em; }
  h2 { font-size: 1.32em; }
  h3 { font-size: 1.14em; }
  h4 { font-size: 1em; font-style: italic; }
  h5, h6 {
    font-size: 0.82em;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  a {
    color: inherit;
    text-decoration-line: underline;
    text-decoration-color: color-mix(in srgb, currentColor 34%, transparent);
    text-decoration-thickness: 0.06em;
    text-underline-offset: 0.16em;
  }

  a:active { opacity: 0.65; }

  img, svg, video, canvas {
    max-width: 100%;
    height: auto;
  }

  img {
    display: block;
    margin: 1.5em auto;
    border-radius: 2px;
  }

  figure { margin: 1.7em 0; }
  figure img { margin: 0 auto; }
  figcaption {
    margin-top: 0.6em;
    font-size: 0.84em;
    line-height: 1.45;
    text-align: center;
    font-style: italic;
    opacity: 0.72;
  }

  blockquote {
    margin: 1.5em 0;
    padding: 0.1em 0 0.1em 1.1em;
    border-left: 1px solid color-mix(in srgb, currentColor 22%, transparent);
    font-style: italic;
  }

  blockquote p { text-indent: 0; }

  ul, ol {
    margin: 1em 0;
    padding-left: 1.5em;
  }

  li { margin: 0.4em 0; }
  li p { text-indent: 0; }

  hr {
    margin: 2.2em auto;
    width: 42%;
    border: 0;
    border-top: 1px solid color-mix(in srgb, currentColor 24%, transparent);
  }

  table {
    width: 100%;
    margin: 1.5em 0;
    border-collapse: collapse;
    font-size: 0.9em;
  }

  th, td {
    padding: 0.4em 0.6em;
    border-bottom: 1px solid color-mix(in srgb, currentColor 14%, transparent);
    text-align: left;
  }

  pre {
    margin: 1.4em 0;
    padding: 0.9em 1em;
    overflow-x: auto;
    font-size: 0.82em;
    line-height: 1.5;
    background: color-mix(in srgb, currentColor 5%, transparent);
    border-radius: 4px;
  }

  code, kbd, samp {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.9em;
  }

  sup, sub {
    font-size: 0.68em;
    line-height: 0;
  }

  small { font-size: 0.82em; }

  mark.hl {
    color: inherit;
    border-radius: 2px;
    padding: 0.04em 0;
    cursor: pointer;
  }

  mark.hl-amber {
    background: rgba(217, 169, 64, 0.28);
  }

  mark.hl-sage {
    background: rgba(110, 152, 114, 0.26);
  }

  mark.hl-rose {
    background: rgba(194, 108, 108, 0.24);
  }

  mark.hl-ink {
    background: transparent;
    text-decoration: underline wavy color-mix(in srgb, currentColor 55%, transparent);
    text-underline-offset: 0.18em;
  }

  mark.hl[data-has-note="true"] {
    border-bottom: 1.5px dotted color-mix(in srgb, currentColor 55%, transparent);
  }

  b.bionic-fix {
    font-weight: 600;
  }

  [hidden] { display: none !important; }
`

export interface TextSelectionPayload {
  quote: string
  prefix: string
  suffix: string
  rect: DOMRect
}

function getShadowSelection(root: ShadowRoot): Selection | null {
  const shadowSel = (
    root as ShadowRoot & { getSelection?: () => Selection | null }
  ).getSelection?.()
  if (shadowSel && shadowSel.rangeCount > 0) return shadowSel
  const winSel = window.getSelection()
  if (winSel && winSel.rangeCount > 0) return winSel
  return null
}

/**
 * Renders a sanitized chapter into a shadow root. Isolation means the book's
 * own CSS cannot touch the reader, while our paper tokens still inherit in.
 */
export function ShadowHtml({
  html,
  justify,
  annotations = [],
  bionic = false,
  onSelectText,
  onClickHighlight,
}: {
  html: string
  justify: boolean
  annotations?: Annotation[]
  bionic?: boolean
  onSelectText?: (payload: TextSelectionPayload) => void
  onClickHighlight?: (id: string, rect: DOMRect) => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const onSelectRef = useRef(onSelectText)
  const onClickRef = useRef(onClickHighlight)

  useEffect(() => {
    onSelectRef.current = onSelectText
    onClickRef.current = onClickHighlight
  }, [onSelectText, onClickHighlight])

  useEffect(() => {
    const host = ref.current
    if (!host) return
    const root = host.shadowRoot ?? host.attachShadow({ mode: 'open' })
    root.innerHTML = `<style>${SHADOW_CSS}</style><div class="content">${html}</div>`
    const content = root.querySelector('.content') as HTMLElement | null
    if (!content) return
    applyHighlights(content, annotations)
    if (bionic) applyBionic(content)
  }, [html, annotations, bionic])

  useEffect(() => {
    const host = ref.current
    const root = host?.shadowRoot
    if (!host || !root) return

    const handleSelection = () => {
      const sel = getShadowSelection(root)
      if (!sel || sel.isCollapsed) return
      const range = sel.getRangeAt(0)
      const content = root.querySelector('.content')
      if (!content || !content.contains(range.commonAncestorContainer)) return
      const extracted = extractQuoteContext(content, range)
      if (!extracted) return
      const rect = range.getBoundingClientRect()
      if (rect.width === 0 && rect.height === 0) return
      onSelectRef.current?.({ ...extracted, rect })
    }

    const handleClick = (event: Event) => {
      const target = event.target as HTMLElement | null
      const mark = target?.closest?.('mark[data-hl-id]') as HTMLElement | null
      if (!mark) return
      const id = mark.dataset.hlId
      if (!id) return
      const sel = getShadowSelection(root)
      if (sel && !sel.isCollapsed) return
      onClickRef.current?.(id, mark.getBoundingClientRect())
    }

    const onPointerUp = () => {
      window.setTimeout(handleSelection, 20)
    }

    root.addEventListener('pointerup', onPointerUp)
    root.addEventListener('keyup', onPointerUp)
    root.addEventListener('click', handleClick)
    return () => {
      root.removeEventListener('pointerup', onPointerUp)
      root.removeEventListener('keyup', onPointerUp)
      root.removeEventListener('click', handleClick)
    }
  }, [])

  return <div ref={ref} data-justify={justify ? 'true' : 'false'} />
}
