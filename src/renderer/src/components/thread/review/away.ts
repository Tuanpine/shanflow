// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { CodeReviewTarget } from '@shared/protocol'
import { awayFrom } from '@shared/code-review'
import { useStore } from '../../../store'

export function useAwayBranch(sessionId: string, target: CodeReviewTarget | undefined): { away?: string; known: boolean } {
  const branch = target?.kind === 'branch' ? target.branch : undefined
  const changes = useStore((s) => s.changes[sessionId])
  const [current, setCurrent] = useState<string | null>()
  useEffect(() => {
    if (!branch) return
    let live = true
    void window.api.gitBranch(sessionId).then((b) => live && setCurrent(b))
    return () => {
      live = false
    }
  }, [sessionId, branch, changes])
  if (!branch) return { known: true }
  if (current === undefined) return { known: false }
  const away = awayFrom(target, current)
  return away ? { away, known: true } : { known: true }
}
