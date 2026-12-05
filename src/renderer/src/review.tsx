// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import React from 'react'
import ReactDOM from 'react-dom/client'
import { ReviewApp } from './review/ReviewApp'
import { applyDocZoom } from './fontScale'
import { applyMutedContrast } from './mutedContrast'
import { trace } from './components/lib/trace'
import { loadKeyboardLayout } from './components/lib/chords'
import { runMenuCommands } from './shortcuts/window-bindings'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import './review/review.css'
import './review/reader/reader.css'

async function applyReviewTheme(): Promise<void> {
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

applyReviewTheme()
applyViewerScale()
applyViewerMutedContrast()
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyReviewTheme)

trace('app')('boot', { window: 'review' })
loadKeyboardLayout()
runMenuCommands()
document.documentElement.dataset.platform = window.api.platform

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ReviewApp />
  </React.StrictMode>
)
