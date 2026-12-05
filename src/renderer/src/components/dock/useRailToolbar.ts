// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { isComposing } from '../lib/keyboard'
import type { RailTool } from '../../rail'

export const STEP: Record<string, (i: number, n: number) => number> = {
  ArrowDown: (i, n) => (i + 1) % n,
  ArrowUp: (i, n) => (i - 1 + n) % n,
  Home: () => 0,
  End: (_, n) => n - 1
}

const TILE = '.prail-btn'

export interface RailToolbar {
  onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => void
  tile: (id: RailTool) => { tabIndex: number; onFocus: () => void }
}

export function useRailToolbar(order: readonly RailTool[], current: RailTool | null): RailToolbar {
  const [at, setAt] = useState<RailTool | null>(null)
  const stop = at ?? current ?? order[0]
  return {
    onKeyDown: (e) => {
      const step = STEP[e.key]
      if (!step || e.defaultPrevented || isComposing(e) || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return
      const tiles = [...e.currentTarget.querySelectorAll<HTMLElement>(TILE)]
      const i = tiles.indexOf(document.activeElement as HTMLElement)
      if (i < 0) return
      e.preventDefault()
      tiles[step(i, tiles.length)]!.focus()
    },
    tile: (id) => ({ tabIndex: id === stop ? 0 : -1, onFocus: () => setAt(id) })
  }
}
