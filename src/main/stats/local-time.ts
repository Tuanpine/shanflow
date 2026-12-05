// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function dayKey(ms: number): string {
  const d = new Date(ms)
  const pad = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export interface LocalHour {
  day: string
  hour: number
}
export type LocalHourCache = Map<number, LocalHour>

export function localHour(cache: LocalHourCache, ms: number): LocalHour {
  const bucket = Math.floor(ms / 3_600_000)
  let info = cache.get(bucket)
  if (!info) {
    info = { day: dayKey(ms), hour: new Date(ms).getHours() }
    cache.set(bucket, info)
  }
  return info
}
