// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { mkdirSync, rmSync, writeFileSync } from 'fs'
import { readFile } from 'fs/promises'
import { homedir } from 'os'
import { join } from 'path'
import { codexAgentSessionId } from '@shared/codex'
import type { CarriedConversation, CarrySource, TranscriptStore } from '../ports'
import { cleanCarry } from '../history/carry-clean'
import { transcriptPath } from '../transcript'
import { discardRewindRoots, loadRewindRoots } from '../transcript/rewind-sidecar'

export interface CarryToCodexDeps {
  claude: Pick<TranscriptStore, 'forkBefore' | 'deleteTranscript'>
  codex: {
    importClaude(path: string, cwd: string): Promise<string>
  }
}

const scratchDir = (): string => join(homedir(), '.claude', 'projects', 'shanflow-carry')

export async function carryToCodex(deps: CarryToCodexDeps, source: CarrySource): Promise<CarriedConversation | undefined> {
  const copy = await deps.claude.forkBefore(source.agentSessionId, source.anchor, source.cwd)
  if (copy.kind === 'fresh') return undefined
  const { raw, roots } = await takeCopy(deps.claude, copy.agentSessionId, source.cwd)
  const { lines, ...carried } = cleanCarry(raw, roots)
  const file = join(scratchDir(), `${copy.agentSessionId}.jsonl`)
  try {
    mkdirSync(scratchDir(), { recursive: true })
    writeFileSync(file, `${[JSON.stringify({ cwd: source.cwd }), ...lines].join('\n')}\n`)
    return { agentSessionId: codexAgentSessionId(await deps.codex.importClaude(file, source.cwd)), ...carried }
  } finally {
    rmSync(file, { force: true })
  }
}

async function takeCopy(claude: CarryToCodexDeps['claude'], copyId: string, cwd: string): Promise<{ raw: string; roots: string[] }> {
  try {
    return { raw: await readFile(transcriptPath(cwd, copyId), 'utf8'), roots: loadRewindRoots(copyId) }
  } finally {
    await claude.deleteTranscript(cwd, copyId)
    discardRewindRoots(copyId)
  }
}
