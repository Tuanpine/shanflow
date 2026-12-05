// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, readdirSync } from 'fs'
import { homedir } from 'os'
import { join } from 'path'

const projectsRoot = (): string => join(homedir(), '.claude', 'projects')

export function encodeProjectDir(projectPath: string): string {
  return projectPath.replace(/[^a-zA-Z0-9]/g, '-')
}

export function projectTranscriptsDir(projectPath: string): string {
  return join(projectsRoot(), encodeProjectDir(projectPath))
}

export function transcriptPath(projectPath: string, agentSessionId: string): string {
  return join(transcriptDir(projectPath, agentSessionId), `${agentSessionId}.jsonl`)
}

export function transcriptDir(projectPath: string, agentSessionId: string): string {
  const own = projectTranscriptsDir(projectPath)
  const name = `${agentSessionId}.jsonl`
  if (existsSync(join(own, name))) return own
  return movedTo(name) ?? own
}

function movedTo(name: string): string | undefined {
  let dirs: string[]
  try {
    dirs = readdirSync(projectsRoot())
  } catch {
    return undefined
  }
  for (const d of dirs) {
    const dir = join(projectsRoot(), d)
    if (existsSync(join(dir, name))) return dir
  }
  return undefined
}
