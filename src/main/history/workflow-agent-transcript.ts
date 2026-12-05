// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { HistoryItem } from '@shared/protocol'
import { readTranscript, readTrailing } from '../transcript'
import { parseHistory } from './parse-history'
import { subAgentTranscriptFile, workflowAgentTranscriptFile } from './subagent-transcript-files'
import { droppedByCompaction, latestEffort } from './subagent-transcript-scan'

const EFFORT_TAIL_BYTES = 1024 * 1024

export function getWorkflowAgentHistory(projectPath: string, ownerAgentSessionId: string, agentId: string): HistoryItem[] {
  const file = workflowAgentTranscriptFile(projectPath, ownerAgentSessionId, agentId)
  return file ? parseHistory(readTranscript(file)) : []
}

export function subAgentEffort(projectPath: string, ownerAgentSessionId: string, id: string): string | undefined {
  const file = subAgentTranscriptFile(projectPath, ownerAgentSessionId, id)
  return file ? latestEffort(readTrailing(file, EFFORT_TAIL_BYTES).raw) : undefined
}

export function subAgentDroppedTokens(projectPath: string, ownerAgentSessionId: string, id: string): number {
  const file = subAgentTranscriptFile(projectPath, ownerAgentSessionId, id)
  return file ? droppedByCompaction(readTranscript(file)) : 0
}
