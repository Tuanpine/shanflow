// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { XMark } from '../../icons'

export function Delta({
  additions,
  deletions,
  className
}: {
  additions: number
  deletions: number
  className?: string | undefined
}) {
  if (additions <= 0 && deletions <= 0) return null
  return (
    <span className={className ? `act-stat ${className}` : 'act-stat'}>
      {additions > 0 && <span className="add">+{additions}</span>}
      {additions > 0 && deletions > 0 && ' '}
      {deletions > 0 && <span className="del">−{deletions}</span>}
    </span>
  )
}

const MAX_FAIL_TIP = 240
export function failTip(output: string): string {
  const text = output.trim()
  if (!text) return 'Failed'
  const cut = text.length > MAX_FAIL_TIP ? `${text.slice(0, MAX_FAIL_TIP)}…` : text
  return `Failed: ${cut}`
}

export function FailMark({ output }: { output: string }) {
  const tip = failTip(output)
  return (
    <span className="act-fail" role="img" aria-label={tip} data-tip={tip}>
      <XMark />
    </span>
  )
}
