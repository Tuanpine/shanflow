// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserControl } from './protocol'

interface ZoomPage {
  url: string
  control: BrowserControl
}

export function zoomHeld(url: string, sameProject: readonly ZoomPage[]): boolean {
  return zoomHolder(url, sameProject) !== undefined
}

export function zoomHolder<T extends ZoomPage>(url: string, sameProject: readonly T[]): T | undefined {
  const host = hostOf(url)
  return sameProject.find((p) => p.control === 'agent' && hostOf(p.url) === host)
}

function hostOf(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url
  }
}
