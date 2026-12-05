// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function siteParts(url: string): { site: string; page: string } {
  try {
    const { origin, pathname } = new URL(url)
    return { site: origin, page: pathname === '/' ? '' : pathname }
  } catch {
    return { site: url, page: '' }
  }
}
