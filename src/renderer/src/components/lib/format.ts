// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function fmtDuration(secs: number): string {
  return secs >= 60 ? `${Math.floor(secs / 60)}m ${secs % 60}s` : `${secs}s`
}

export function fmtTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n)
}

export function formatDuration(ms?: number): string | undefined {
  if (!ms || ms < 0) return undefined
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}h ${m}m ${s}s`
  return m > 0 ? `${m}m ${s}s` : `${s}s`
}

export function formatStopwatch(ms?: number): string | undefined {
  if (ms == null || ms < 0) return undefined
  return formatDuration(ms) ?? '0s'
}

export function tokensShort(n?: number): string {
  if (!n) return '0'
  return n >= 1000 ? `${Math.round(n / 1000)}k` : String(n)
}
