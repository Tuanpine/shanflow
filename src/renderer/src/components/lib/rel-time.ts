// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function relTime(ts: number, now = Date.now()): string {
  const diff = now - ts
  const m = Math.floor(diff / 60000)
  if (m < 1) return 'now'
  if (m < 60) return `${m}m`
  const h = Math.floor(m / 60)
  if (h < 24) return `${h}h`
  const d = Math.floor(h / 24)
  return `${d}d`
}

export function relAgo(ts: number): string {
  const r = relTime(ts)
  return r === 'now' ? 'just now' : `${r} ago`
}
