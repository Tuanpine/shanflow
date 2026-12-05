// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCopyFeedback } from '../../lib/clipboard'
import { Check, Copy } from '../../icons'

export function CodeCopyButton({ getText }: { getText: () => string }) {
  const { copied, copy } = useCopyFeedback(getText)
  return (
    <button
      type="button"
      className={`code-copy${copied ? ' copied' : ''}`}
      aria-label={copied ? 'Copied' : 'Copy code'}
      onClick={copy}
    >
      {copied ? '✓ Copied' : <>{<Copy />} Copy</>}
    </button>
  )
}

export function IconCopyButton({
  className,
  label,
  tip,
  getText
}: {
  className: string
  label: string
  tip: string
  getText: () => string
}) {
  const { copied, copy } = useCopyFeedback(getText)
  return (
    <button
      className={`${className}${copied ? ' flash' : ''}`}
      aria-label={label}
      data-tip={tip}
      onMouseDown={(e) => e.preventDefault()}
      onClick={copy}
    >
      {copied ? <Check /> : <Copy />}
    </button>
  )
}
