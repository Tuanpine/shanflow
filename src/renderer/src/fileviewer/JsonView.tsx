// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo, useState } from 'react'
import type { FileContent } from '@shared/protocol'

const MAX_CHILDREN = 500

export function JsonView({
  content,
  fallback
}: {
  content: FileContent
  fallback: React.JSX.Element
}): React.JSX.Element {
  const parsed = useMemo(() => {
    try {
      return { ok: true as const, value: JSON.parse(content.text ?? '') as unknown }
    } catch {
      return { ok: false as const }
    }
  }, [content.text])
  if (!parsed.ok) return fallback
  return (
    <div className="fv-pane show fv-json">
      <JsonNode k={null} v={parsed.value} depth={0} />
    </div>
  )
}

function JsonNode({
  k,
  v,
  depth
}: {
  k: string | null
  v: unknown
  depth: number
}): React.JSX.Element {
  const [open, setOpen] = useState(depth < 2)
  if (v !== null && typeof v === 'object') {
    const isArr = Array.isArray(v)
    const entries = isArr
      ? (v as unknown[]).map((x, i) => [String(i), x] as const)
      : Object.entries(v as Record<string, unknown>)
    const shown = entries.slice(0, MAX_CHILDREN)
    return (
      <div className="jn">
        <button
          type="button"
          className="jn-head"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
        >
          <span className={`jn-arrow${open ? ' open' : ''}`} />
          {k != null && <span className="jn-key">{k}</span>}
          <span className="jn-hint">{isArr ? `[${entries.length}]` : `{${entries.length}}`}</span>
        </button>
        {open && (
          <div className="jn-kids">
            {shown.map(([ck, cv]) => (
              <JsonNode key={ck} k={ck} v={cv} depth={depth + 1} />
            ))}
            {entries.length > shown.length && (
              <div className="jn-more">… {entries.length - shown.length} more — Raw has them all</div>
            )}
          </div>
        )}
      </div>
    )
  }
  return (
    <div className="jn-leaf">
      {k != null && <span className="jn-key">{k}</span>}
      <span className={`jn-val ${v === null ? 'null' : typeof v}`}>{JSON.stringify(v)}</span>
    </div>
  )
}
