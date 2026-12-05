// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useMemo } from 'react'
import { sessionRoot, type FileChange } from '@shared/protocol'
import { useStore } from '../../store'

export function useGitFiles(): (absPath: string | undefined) => FileChange | undefined {
  const root = useStore((s) => {
    const x = s.sessions.find((y) => y.id === s.activeId)
    return x ? sessionRoot(x) : null
  })
  const summary = useStore((s) => (s.activeId ? s.changes[s.activeId] : undefined))
  const byAbs = useMemo(() => {
    const m = new Map<string, FileChange>()
    if (root && summary) for (const f of summary.files) m.set(`${root}/${f.path}`, f)
    return m
  }, [root, summary])
  return useCallback((abs) => (abs ? byAbs.get(abs) : undefined), [byAbs])
}
