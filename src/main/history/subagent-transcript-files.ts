// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, readdirSync, readFileSync } from 'fs'
import { join } from 'path'
import { transcriptDir } from '../transcript'

const AGENT_ID = /^[a-z0-9]+$/i
const SUBAGENT_ID = /^[a-z0-9_]+$/i

const subagentsDir = (projectPath: string, ownerAgentSessionId: string): string =>
  join(transcriptDir(projectPath, ownerAgentSessionId), ownerAgentSessionId, 'subagents')

export function workflowAgentTranscriptFile(
  projectPath: string,
  ownerAgentSessionId: string,
  agentId: string
): string | undefined {
  if (!AGENT_ID.test(agentId)) return undefined
  const runs = join(subagentsDir(projectPath, ownerAgentSessionId), 'workflows')
  if (!existsSync(runs)) return undefined
  for (const run of readdirSync(runs)) {
    const file = join(runs, run, `agent-${agentId}.jsonl`)
    if (existsSync(file)) return file
  }
  return undefined
}

export function subAgentTranscriptFile(projectPath: string, ownerAgentSessionId: string, id: string): string | undefined {
  if (!SUBAGENT_ID.test(id)) return undefined
  const dir = subagentsDir(projectPath, ownerAgentSessionId)
  if (!existsSync(dir)) return undefined
  const direct = join(dir, `agent-${id}.jsonl`)
  if (existsSync(direct)) return direct
  return workflowAgentTranscriptFile(projectPath, ownerAgentSessionId, id) ?? agentFileByToolCall(dir, id)
}

function agentFileByToolCall(dir: string, toolUseId: string): string | undefined {
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.meta.json')) continue
    try {
      const meta = JSON.parse(readFileSync(join(dir, name), 'utf8')) as { toolUseId?: unknown }
      if (meta.toolUseId === toolUseId) return join(dir, name.replace(/\.meta\.json$/, '.jsonl'))
    } catch {
    }
  }
  return undefined
}
