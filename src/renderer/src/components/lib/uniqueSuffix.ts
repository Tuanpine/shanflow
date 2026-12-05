// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const SEP = /[\\/]/

const segments = (path: string): string[] => path.split(SEP).filter(Boolean)

export function shortestUniqueSuffix(path: string, siblings: string[]): string {
  const seg = segments(path)
  const others = siblings.filter((s) => s !== path).map(segments)
  for (let n = 1; n <= seg.length; n++) {
    const tail = seg.slice(-n).join('/')
    if (!others.some((o) => o.slice(-n).join('/') === tail)) return tail
  }
  return seg.join('/')
}

export function splitName(shown: string): { dir: string; base: string } {
  const cut = Math.max(shown.lastIndexOf('/'), shown.lastIndexOf('\\'))
  return cut < 0 ? { dir: '', base: shown } : { dir: shown.slice(0, cut + 1), base: shown.slice(cut + 1) }
}

export const leafName = (path: string): string => segments(path).pop() ?? path
