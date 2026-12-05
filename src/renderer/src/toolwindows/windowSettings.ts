// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { applyDocZoom } from '../fontScale'
import { applyMutedContrast } from '../mutedContrast'

export async function applyToolWindowSettings(): Promise<void> {
  const s = await window.api.getSettings().catch(() => null)
  const pref = s?.themePref ?? 'system'
  const paint = (): void => {
    const dark = pref === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : pref === 'dark'
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }
  paint()
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint)
  if (!s) return
  if (s.density === 'compact') document.documentElement.dataset.density = 'compact'
  applyDocZoom(s.appFontScale)
  applyMutedContrast(s.mutedTextContrast)
}
