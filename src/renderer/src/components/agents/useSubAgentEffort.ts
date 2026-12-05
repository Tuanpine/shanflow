// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { fetchSubAgentEffort } from '../../store/helpers'
import { useEffortLevel } from './useEffortLevel'

export function useSubAgentEffort(agentId: string | undefined, version: string): string | undefined {
  const activeId = useStore((s) => s.activeId)
  return useEffortLevel(fetchSubAgentEffort, activeId, agentId, version)
}
