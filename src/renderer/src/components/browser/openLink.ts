// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { openOutside } from './openOutside'

export function openLinkInApp(href: string): void {
  const { activeId, openLinkInBrowser } = useStore.getState()
  if (!activeId) return openOutside(href)
  void openLinkInBrowser(activeId, href).then((ok) => {
    if (!ok) openOutside(href)
  })
}
