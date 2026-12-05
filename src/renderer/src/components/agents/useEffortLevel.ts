// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { effortLabel } from '../../tasks/task-view'

export function useEffortLevel(
  read: (scope: string, agentId: string) => Promise<string | undefined>,
  scope: string | null,
  agentId: string | undefined,
  version: string
): string | undefined {
  const [got, setGot] = useState<{ id: string; level: string | undefined }>()
  const level = got && got.id === agentId ? got.level : undefined
  const refetch = level === undefined ? version : ''
  useEffect(() => {
    if (!scope || !agentId) return
    let current = true
    void read(scope, agentId)
      .catch(() => undefined)
      .then((level) => {
        if (current) setGot({ id: agentId, level })
      })
    return () => {
      current = false
    }
  }, [scope, agentId, refetch])
  return level === undefined ? undefined : effortLabel(level)
}
