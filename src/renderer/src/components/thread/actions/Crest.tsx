// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function Crest({
  text,
  active,
  className
}: {
  text: string
  active: boolean
  className?: string | undefined
}) {
  if (!active) return <span className={className}>{text}</span>
  return (
    <span className={className}>
      <span className="crest">{text}</span>
    </span>
  )
}
