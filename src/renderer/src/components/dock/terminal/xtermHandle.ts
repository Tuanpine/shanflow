// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Terminal } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
import { trace } from '../../lib/trace'
import { codeFontPx, docZoom } from '../../../fontScale'
import { platform } from '../../lib/chords'
import { macTerminalKey, windowsTerminalKey } from './terminalKeys'
import { appTakes } from './shellKeys'
import { createTermSearch, type TermSearch } from './termSearch'
import { linkHandler, urlLinkProvider } from './termLinks'

const log = trace('terminal')

export interface TerminalHandle {
  search: TermSearch
  mount(el: HTMLElement): void
  write(data: string, drawn?: () => void): void
  onData(cb: (data: string) => void): () => void
  onSelectionChange(cb: () => void): () => void
  getSelection(): string
  fit(grid?: { cols: number; rows: number }): { cols: number; rows: number }
  focus(): void
  dispose(): void
}

export type TerminalFactory = () => TerminalHandle

function loadWebgl(term: Terminal): void {
  try {
    const webgl = new WebglAddon()
    webgl.onContextLoss(() => webgl.dispose())
    term.loadAddon(webgl)
  } catch (e) {
    log('xterm.webgl-unavailable', { error: e instanceof Error ? e.message : String(e) })
  }
}

function cssVar(name: string, fallback: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim()
  return v || fallback
}

const fontPx = (): number => Math.round(codeFontPx() * docZoom())

export const createPlainXterm: TerminalFactory = () => createXterm({ webgl: false, transparent: true })

export function createXterm({ webgl = true, transparent = false }: { webgl?: boolean; transparent?: boolean } = {}): TerminalHandle {
  const term = new Terminal({
    allowTransparency: transparent,
    fontFamily: cssVar('--mono', 'ui-monospace, Menlo, monospace'),
    fontSize: fontPx(),
    lineHeight: 1.2,
    cursorBlink: true,
    allowProposedApi: true,
    linkHandler,
    theme: {
      background: transparent ? 'rgba(0, 0, 0, 0)' : cssVar('--term-bg', '#2b2925'),
      foreground: cssVar('--term-text', '#e8e3d8'),
      cursor: cssVar('--term-text', '#e8e3d8'),
      selectionBackground: cssVar('--selection', 'rgba(79, 160, 220, 0.35)'),
      blue: '#6E9BD8',
      brightBlue: '#9DBDEC'
    }
  })
  const fit = new FitAddon()
  term.loadAddon(fit)
  term.registerLinkProvider(urlLinkProvider(term))
  const search = createTermSearch(term, { accent: cssVar('--term-accent', '#d9a441'), bg: cssVar('--term-bg', '#2b2925') })
  const ownKey = platform() === 'mac' ? macTerminalKey : windowsTerminalKey
  term.attachCustomKeyEventHandler((e) => !appTakes(e) && ownKey(e, term))
  let disposed = false
  return {
    search,
    mount(el) {
      term.open(el)
      if (webgl) loadWebgl(term)
      fit.fit()
      log('xterm.mount', { cols: term.cols, rows: term.rows })
    },
    write: (data, drawn) => term.write(data, drawn),
    onData: (cb) => {
      const d = term.onData(cb)
      return () => d.dispose()
    },
    onSelectionChange: (cb) => {
      const d = term.onSelectionChange(cb)
      return () => d.dispose()
    },
    getSelection: () => term.getSelection(),
    fit: (grid) => {
      if (term.options.fontSize !== fontPx()) term.options.fontSize = fontPx()
      if (grid) term.resize(grid.cols, grid.rows)
      else fit.fit()
      log('xterm.fit', { cols: term.cols, rows: term.rows })
      return { cols: term.cols, rows: term.rows }
    },
    focus: () => term.focus(),
    dispose: () => {
      if (disposed) return
      disposed = true
      log('xterm.dispose')
      term.dispose()
    }
  }
}
