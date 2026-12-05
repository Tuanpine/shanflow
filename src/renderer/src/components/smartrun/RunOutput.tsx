// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useState } from 'react'

export interface RunOutputPart {
  cmd?: string | undefined
  text: string
}

export function RunOutput({ parts, tail, live }: { parts: RunOutputPart[]; tail?: string | undefined; live: boolean }): React.JSX.Element {
  const [el, setEl] = useState<HTMLPreElement | null>(null)
  const [stick, setStick] = useState(true)
  const size = parts.reduce((n, p) => n + p.text.length, 0)

  useEffect(() => {
    if (el && stick) el.scrollTop = el.scrollHeight
  }, [el, size, stick])

  return (
    <pre
      ref={setEl}
      className="run-out"
      onScroll={() => {
        if (el) setStick(el.scrollTop + el.clientHeight >= el.scrollHeight - 8)
      }}
    >
      {parts.length === 0 && <span className="dim">{live ? 'Waiting for output…' : 'Its output shows here while it runs.'}</span>}
      {parts.map((p, i) => (
        <Fragment key={i}>
          {i > 0 && !parts[i - 1]!.text.endsWith('\n') && '\n'}
          {p.cmd && <span className="dim">$ {p.cmd}{'\n'}</span>}
          {p.text}
        </Fragment>
      ))}
      {tail && parts.length > 0 && <span className="dim">{`\n${tail}`}</span>}
    </pre>
  )
}
