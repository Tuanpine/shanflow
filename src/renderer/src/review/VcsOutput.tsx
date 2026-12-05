// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'

export function VcsOutput({ text }: { text: string }): React.JSX.Element {
  const [copied, setCopied] = useState(false)
  const copy = (): void => {
    void navigator.clipboard?.writeText(text)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1200)
  }
  return (
    <>
      <pre className="vcs-out">{text}</pre>
      <div className="vcs-out-foot">
        <span className="vo-hint">Output shown verbatim</span>
        <button type="button" className="vcs-copy" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>
    </>
  )
}
