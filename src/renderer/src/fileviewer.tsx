// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import React from 'react'
import ReactDOM from 'react-dom/client'
import { FileViewerApp } from './fileviewer/FileViewerApp'
import { applyDocZoom } from './fontScale'
import { applyMutedContrast } from './mutedContrast'
import { trace } from './components/lib/trace'
import { loadKeyboardLayout } from './components/lib/chords'
import { runMenuCommands } from './shortcuts/window-bindings'
import { restoreToolWidths } from './components/lib/placement/widths'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import './fileviewer/fileviewer.css'
import './review/review.css'
import './review/reader/reader.css'

async function applyViewerTheme(): Promise<void> {
  let pref: 'light' | 'dark' | 'system' = 'system'
  try {
    pref = (await window.api.getSettings()).themePref ?? 'system'
  } catch {
  }
  const dark =
    pref === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : pref === 'dark'
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
}

async function applyWindowDensity(): Promise<void> {
  try {
    if ((await window.api.getSettings()).density === 'compact')
      document.documentElement.dataset.density = 'compact'
  } catch {
  }
}
applyWindowDensity()

async function applyViewerScale(): Promise<void> {
  try {
    applyDocZoom((await window.api.getSettings()).viewerFontScale ?? 100)
  } catch {
  }
}

async function applyViewerMutedContrast(): Promise<void> {
  try {
    applyMutedContrast((await window.api.getSettings()).mutedTextContrast)
  } catch {
  }
}

applyViewerTheme()
applyViewerScale()
restoreToolWidths()
applyViewerMutedContrast()
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyViewerTheme)

trace('app')('boot', { window: 'fileviewer' })
loadKeyboardLayout()
runMenuCommands()
document.documentElement.dataset.platform = window.api.platform

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <FileViewerApp />
  </React.StrictMode>
)
