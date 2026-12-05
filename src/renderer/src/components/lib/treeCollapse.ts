// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type FolderAncestors = (path: string) => string[]

export function pathAncestors(path: string): string[] {
  const parts = path.split('/').filter(Boolean)
  parts.pop()
  return parts.map((_, i) => parts.slice(0, i + 1).join('/'))
}

export const folderOf = (file: string | undefined, ancestors: FolderAncestors = pathAncestors): string | undefined =>
  file ? ancestors(file).at(-1) : undefined

export function collapseStep(
  expanded: ReadonlySet<string>,
  anchor: string | undefined,
  ancestors: FolderAncestors = pathAncestors
): Set<string> {
  const open = [...expanded]
  const depth = (dir: string): number => ancestors(dir).length + 1
  const shown = (dir: string): boolean => expanded.has(dir) && ancestors(dir).every((a) => expanded.has(a))
  const chain = anchor ? [...ancestors(anchor), anchor] : []
  const lit = chain.filter(shown)
  if (anchor && lit.length === chain.length)
    return new Set(open.filter((p) => p !== anchor && !p.startsWith(`${anchor}/`)))
  const level = lit.length ? depth(lit.at(-1)!) : Math.max(0, ...open.filter(shown).map(depth))
  return new Set(open.filter((p) => depth(p) < level))
}

export function expandStep(
  expanded: ReadonlySet<string>,
  anchor: string | undefined,
  folders: readonly string[],
  ancestors: FolderAncestors = pathAncestors
): Set<string> {
  if (anchor) {
    const chain = [...ancestors(anchor), anchor]
    if (chain.some((d) => !expanded.has(d))) return new Set([...expanded, ...chain])
  }
  const shut = folders.filter(
    (d) =>
      !expanded.has(d) && (!anchor || d.startsWith(`${anchor}/`)) && ancestors(d).every((a) => expanded.has(a))
  )
  if (!shut.length) return new Set(expanded)
  const depth = (d: string): number => ancestors(d).length
  const next = Math.min(...shut.map(depth))
  return new Set([...expanded, ...shut.filter((d) => depth(d) === next)])
}
