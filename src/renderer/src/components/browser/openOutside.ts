// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { fileUrlPath } from './address'
import { browserHost } from './state/bound'

export function openOutside(url: string): void {
  const path = fileUrlPath(url)
  if (path) browserHost().openPath?.(path)
  else if (url) window.open(url)
}
