// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { WindowKind } from './app-menu'

const OWN: Readonly<Record<Exclude<WindowKind, 'main'>, ReadonlySet<string>>> = {
  viewer: new Set(['find', 'findNext', 'findPrev', 'zoomIn', 'zoomOut', 'zoomReset', 'close', 'tab.prev', 'tab.next']),
  review: new Set(['find', 'findNext', 'findPrev', 'zoomIn', 'zoomOut', 'zoomReset', 'close', 'push'])
}

export function commandTarget(id: string, focused: WindowKind): 'focused' | 'main' {
  return focused === 'main' || OWN[focused].has(id) ? 'focused' : 'main'
}
