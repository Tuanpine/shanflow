// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { CodeReviewGlyph } from '../../icons'
import { FindingLink } from './FindingRow'

const PLACE = /^(.+):(\d+)(?:-(\d+))?$/

function FixLine({ line }: { line: string }) {
  const body = line.replace(/^- /, '')
  const at = body.lastIndexOf(' · ')
  const m = at < 0 ? null : PLACE.exec(body.slice(at + 3))
  if (!m) return <li>{body}</li>
  const place = { file: m[1]!, line: Number(m[2]), ...(m[3] && { endLine: Number(m[3]) }) }
  return (
    <li>
      <span className="cr-fx-t">{body.slice(0, at)}</span>
      <FindingLink place={place} />
    </li>
  )
}

export function FixBody({ head }: { head: string }) {
  const [ask, ...lines] = head.split('\n')
  return (
    <>
      <div className="cr-fx-h">
        <CodeReviewGlyph />
        {ask}
      </div>
      {lines.length > 0 && (
        <ul className="cr-fx">
          {lines.map((l, i) => (
            <FixLine key={i} line={l} />
          ))}
        </ul>
      )}
    </>
  )
}
