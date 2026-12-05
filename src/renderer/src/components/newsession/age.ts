// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function relAge(epochMs: number): string {
  const unit = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'} ago`
  const mins = Math.floor((Date.now() - epochMs) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return unit(mins, 'min')
  const hours = Math.floor(mins / 60)
  if (hours < 24) return unit(hours, 'hour')
  const days = Math.floor(hours / 24)
  if (days < 30) return unit(days, 'day')
  const months = Math.floor(days / 30)
  if (months < 12) return unit(months, 'month')
  return unit(Math.floor(days / 365), 'year')
}
