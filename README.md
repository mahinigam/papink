# Papink

<p align="center">
  <a href="https://papink.vercel.app">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="./assets/papink-dark.svg" />
      <source media="(prefers-color-scheme: light)" srcset="./assets/papink-light.svg" />
      <img alt="papink — adaptive editorial SVG plate" src="./assets/papink-light.svg" width="100%" />
    </picture>
  </a>
</p>

**A quiet, offline-first e-reader for EPUB and PDF books, rendered as paper and ink.**

**Live app:** https://papink.vercel.app

Papink runs completely in your browser and installs as a standalone app on desktop and Android. Your books, reading progress, bookmarks, highlights, and margin notes never leave your device.

---

## Features

- **Authentic Front-Lit E-Ink Physics**: Five tactile paper stocks (`Carta`, `Cream`, `Kraft`, `Sage`, `Night`) with Weber–Fechner frontlight response, bezel LED diffusion, subtle paper grain, ink-bleed typography, and smooth circadian evening warmth.
- **Kindle-Class Reading & Study Tools**:
  - **Offline English Dictionary (2025 Edition)**: 152,000+ modern words, IPA pronunciations, definitions, usage examples, and synonyms—downloadable once (~8.2 MB) with a live progress bar and stored in IndexedDB for instant offline lookups.
  - **Left-edge brightness swipe** to dim or brighten on the fly without leaving your page.
  - **Quick Light Popover** (`Sun` icon) with **Daylight**, **Lamp**, and **Bedtime** presets.
  - **Pace tracking**: tap the bottom progress readout to cycle between `%`, time left in chapter, and time left in book.
- **Study & Deep Reading Tools**:
  - **Highlights & Margin Notes** in EPUBs (4 ink/highlighter tints) with a **Notebook** drawer and one-click **Markdown export** (`.md`).
  - **Bookmarks** with a physical top-right silk ribbon indicator.
  - **In-Book Search** across all EPUB chapters and PDF pages, plus **PDF Outline (Contents)**.
  - Optional **Focus Ruler** and **Anchor (Bionic) Reading** toggles in **Reading settings** (`Aa`).

---

## Onboarding & Usage Guide

### 1. Desktop / Laptop (Chrome, Edge, Safari)
1. Open **https://papink.vercel.app** in your browser.
2. **Try it immediately**: Click **Try a sample book** on the empty shelf to load *The Quiet Cartographer* and see the **Welcome to Papink** quick guide, or drag and drop any `.epub` or `.pdf` file onto the shelf.
3. **Install as a standalone app** (optional, Chrome/Edge): Click the **Install** icon on the right side of the address bar. Once `"Papink is ready offline."` appears, Papink works offline even with no internet connection.

### 2. Android Phone (Installed PWA)
1. Open **https://papink.vercel.app** in **Chrome on Android**.
2. Tap **⋮ (Menu) → Add to Home screen → Install** (or accept Chrome's install banner).
3. Launch **Papink** from your home screen—it opens full-screen without a browser bar.
4. Tap **Drop a book here** to pick any `.epub` or `.pdf` from **Downloads**, **Files**, or **Google Drive**.
5. **App updates**: Papink checks for updates automatically when returning to the foreground, or you can tap the **Check for updates** button in the Library header (or **Reading settings → App Updates**) to download and install the latest release with a live progress bar—keeping all your books, highlights, and notes safe.

---

## Controls & Shortcuts

| Action | Touch / Mouse | Keyboard |
| --- | --- | --- |
| Toggle reader toolbar | Tap center of page | `Escape` (closes open sheets/popovers) |
| Quiet Study fullscreen | Tap **Expand** icon in top bar | `F` (or `Esc` to exit) |
| Adjust frontlight | Slide up/down along the **left edge** | `Alt + ↑` / `Alt + ↓` |
| Quick light presets | Tap **Sun** icon in top bar | — |
| Define / Highlight / Note | Select text in an EPUB | — |
| Switch pace readout | Tap `%` in bottom footer | — |

---

## Privacy & Local Storage

- **No accounts, no cloud sync, no file uploads.**
- Books, covers, bookmarks, highlights, and notes are stored locally in your browser's **IndexedDB** (`papink`).
- Reading preferences are persisted locally in `localStorage`.

---

## Development & Deployment

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Lint and build for production (includes PWA Service Worker)
npm run lint && npm run build

# Preview production build locally
npx vite preview --port 4173
```

### Deploying to Vercel
Import the repository in Vercel with:
- **Framework Preset**: `Vite`
- **Build Command**: `npm run build`
- **Output Directory**: `dist`

`vercel.json` is pre-configured so `/sw.js` and `/manifest.webmanifest` revalidate cleanly on every deployment.
