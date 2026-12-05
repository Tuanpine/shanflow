// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'child_process'
import { promisify } from 'util'
import { resolveClaudeBinary, sdkSpawnEnv } from './env'

const exec = promisify(execFile)
const CLI_TIMEOUT_MS = 20_000

export async function runClaudeMcpCli(projectPath: string, args: string[]): Promise<void> {
  try {
    await exec(resolveClaudeBinary(), ['mcp', ...args], {
      cwd: projectPath,
      env: sdkSpawnEnv(),
      timeout: CLI_TIMEOUT_MS,
      windowsHide: true
    })
  } catch (e) {
    const err = e as { stderr?: string; code?: unknown; killed?: boolean }
    throw new Error(err.stderr?.trim() || (err.killed ? 'Claude Code took too long to respond.' : `Claude Code failed (${String(err.code)}).`))
  }
}
