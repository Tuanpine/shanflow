// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThemePref } from '@shared/protocol'
import { applyDocZoom, applyFontSizes } from '../fontScale'
import { applyMutedContrast } from '../mutedContrast'

export async function applyToolWindowSettings(): Promise<void> {
  let pref: ThemePref = 'system'
  const paint = (): void => {
    const dark = pref === 'system' ? window.matchMedia('(prefers-color-scheme: dark)').matches : pref === 'dark'
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
  }
  const read = async (): Promise<void> => {
    const s = await window.api.getSettings().catch(() => null)
    if (s) {
      pref = s.themePref
      if (s.density === 'compact') document.documentElement.dataset.density = 'compact'
      else delete document.documentElement.dataset.density
      applyDocZoom(s.appFontScale)
      applyFontSizes(s)
      applyMutedContrast(s.mutedTextContrast)
    }
    paint()
  }
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', paint)
  window.addEventListener('focus', () => void read())
  await read()
}
