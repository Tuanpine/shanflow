// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCopyFeedback } from '../lib/clipboard'

export function Cmd({ text }: { text: string }) {
  const { copied, copy } = useCopyFeedback(() => text)
  return (
    <span className="si-cmd">
      {text}
      <button type="button" onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  )
}
