// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { FileChange, FileContent } from '@shared/protocol'

export function useFullText(sessionId: string | null, selected: FileChange | undefined, summary: unknown, given?: string | null): string | null {
  const [byPath, setByPath] = useState<Record<string, FileContent>>({})
  useEffect(() => setByPath({}), [summary])
  const path = selected?.path
  const wants = !!sessionId && !!selected && !selected.binary && selected.changeType !== 'D' && selected.changeType !== 'A' && selected.changeType !== 'N'
  useEffect(() => {
    if (!wants || !path || byPath[path] !== undefined) return
    let cancelled = false
    window.api
      .readReviewFile(sessionId!, path)
      .then((c) => !cancelled && setByPath((p) => ({ ...p, [path]: c })))
      .catch(() => !cancelled && setByPath((p) => ({ ...p, [path]: { kind: 'missing', path } })))
    return () => {
      cancelled = true
    }
  }, [wants, path, sessionId, byPath])
  const body = path ? byPath[path] : undefined
  if (given !== undefined) return given
  return wants && body?.kind === 'text' && body.text != null && !body.truncated && !selected!.truncated ? body.text : null
}
