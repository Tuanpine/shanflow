// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId } from '@shared/protocol'
import { useStore } from '../../../store'
import { useThreadSession } from '../thread-engine'

export const useOwnProjectId = (): ProjectId | undefined => {
  const sid = useThreadSession()
  return useStore((s) => s.sessions.find((x) => x.id === sid)?.projectId)
}
