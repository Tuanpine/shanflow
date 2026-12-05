// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function resolveViewerPath(projectPath: string | undefined, p: string, home?: string): string {
  if (home && /^~[\\/]/.test(p)) return home + p.slice(1)
  if (isAbsolutePath(p) || !projectPath) return p
  return `${projectPath.replace(/\/+$/, '')}/${p}`
}

export function isAbsolutePath(p: string): boolean {
  return p.startsWith('/') || /^[A-Za-z]:[\\/]/.test(p) || p.startsWith('\\\\')
}

export function isHtmlPath(p: string): boolean {
  return /\.html?$/i.test(p)
}

export function isSvgPath(p: string): boolean {
  return /\.svg$/i.test(p)
}

export function isCsvPath(p: string): boolean {
  return /\.[ct]sv$/i.test(p)
}

export function isMermaidPath(p: string): boolean {
  return /\.(mmd|mermaid)$/i.test(p)
}
