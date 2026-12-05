// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'child_process'
import { promisify } from 'util'
import { resolveClaudeBinary, sdkSpawnEnv } from './env'

const exec = promisify(execFile)
const CLI_TIMEOUT_MS = 30_000
const INSTALL_TIMEOUT_MS = 180_000

interface CliOutcome {
  outcome?: string
  message?: string
}

function failureOf(stdout: string | undefined): string | undefined {
  const last = stdout?.trim().split('\n').pop()
  if (!last?.startsWith('{')) return undefined
  try {
    const result = JSON.parse(last) as CliOutcome
    return result.outcome === 'failed' ? result.message : undefined
  } catch {
    return undefined
  }
}

export async function runClaudePluginCli(cwd: string, args: string[], env: NodeJS.ProcessEnv = sdkSpawnEnv()): Promise<string> {
  try {
    const { stdout } = await exec(resolveClaudeBinary(), ['plugin', ...args], {
      cwd,
      env,
      timeout: args[0] === 'install' ? INSTALL_TIMEOUT_MS : CLI_TIMEOUT_MS,
      maxBuffer: 16 * 1024 * 1024,
      windowsHide: true
    })
    return stdout
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string; code?: unknown; killed?: boolean }
    const reason = failureOf(err.stdout) ?? err.stderr?.replace(/^✘\s*/, '').trim()
    throw new Error(reason || (err.killed ? 'Claude Code took too long to respond.' : `Claude Code failed (${String(err.code)}).`))
  }
}
