// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { FileDoc } from '../icons'

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`
  const units = ['KB', 'MB', 'GB']
  let v = n / 1024
  let i = 0
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`
}

export function FileChip({
  name,
  size,
  onRemove
}: {
  name: string
  size?: number
  onRemove?: () => void
}) {
  return (
    <div className={`file-chip${onRemove ? '' : ' read-only'}`} data-tip={name}>
      <FileDoc className="fc-ic" />
      <span className="fc-body">
        <span className="fc-name">{name}</span>
        {size != null && <span className="fc-size">{formatBytes(size)}</span>}
      </span>
      {onRemove && (
        <button type="button" className="fc-rm" aria-label={`Remove ${name}`} data-tip="Remove" onClick={onRemove}>
          ×
        </button>
      )}
    </div>
  )
}
