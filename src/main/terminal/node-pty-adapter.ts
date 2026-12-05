// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'child_process'
import type { Pty, PtyProcess } from '../ports'
import { logger } from '../platform/logger'
import { shellName, terminalEnv, userShell } from '../platform/user-shell'
import { ShellIntegration } from './shell-integration/shell-integration'

const plog = logger('terminal/node-pty')

interface NodePtyProc {
  readonly pid: number
  readonly process: string | undefined
  write(data: string): void
  resize(cols: number, rows: number): void
  kill(signal?: string): void
  pause(): void
  resume(): void
  onData(listener: (data: string) => void): unknown
  onExit(listener: (e: { exitCode: number; signal?: number }) => void): unknown
}
interface NodePtyModule {
  spawn(
    file: string,
    args: readonly string[],
    opts: { name: string; cwd: string; cols: number; rows: number; env: NodeJS.ProcessEnv }
  ): NodePtyProc
}
type PtyLoader = () => NodePtyModule
export type RunCommand = (file: string, args: string[]) => Promise<string>

const COMMAND_CHARS = 200

const runPs: RunCommand = (file, args) =>
  new Promise((resolve, reject) =>
    execFile(file, args, { timeout: 2000 }, (err, stdout) => (err ? reject(err) : resolve(stdout)))
  )

async function foregroundCommandOf(shellPid: number, run: RunCommand): Promise<string | undefined> {
  try {
    const group = Number((await run('ps', ['-o', 'tpgid=', '-p', String(shellPid)])).trim())
    if (!Number.isInteger(group) || group <= 0 || group === shellPid) return undefined
    const line = (await run('ps', ['-o', 'command=', '-p', String(group)])).trim()
    return line ? line.slice(0, COMMAND_CHARS) : undefined
  } catch {
    return undefined
  }
}

export interface NodePtyOptions {
  load?: PtyLoader
  platform?: NodeJS.Platform
  run?: RunCommand
  integrationDir?: string
}

export function createNodePtyAdapter({
  load = () => require('node-pty'),
  platform = process.platform,
  run = runPs,
  integrationDir
}: NodePtyOptions = {}): Pty {
  const integration = integrationDir === undefined ? undefined : new ShellIntegration(integrationDir)
  let mod: NodePtyModule | null = null
  try {
    mod = load()
  } catch (e) {
    plog.warn(`node-pty failed to load — terminal unavailable: ${e instanceof Error ? e.message : e}`)
    mod = null
  }
  const loaded = mod

  return {
    available: loaded !== null,
    spawn(opts): PtyProcess {
      const env = terminalEnv(process.env, platform)
      const plain = { ...userShell(platform), env }
      const shell = opts.command ? { ...opts.command, env } : (integration?.launch(plain) ?? plain)
      const proc = loaded!.spawn(shell.file, shell.args, {
        name: 'xterm-256color',
        cwd: opts.cwd,
        cols: opts.cols,
        rows: opts.rows,
        env: shell.env
      })
      const own = shellName(shell.file)
      return {
        write: (data) => proc.write(data),
        resize: (cols, rows) => proc.resize(cols, rows),
        kill: () => proc.kill(),
        pause: () => proc.pause(),
        resume: () => proc.resume(),
        busy: () => {
          if (platform === 'win32') return undefined
          const fg = proc.process
          if (fg === undefined) return true
          const name = shellName(fg)
          return name !== '' && name !== own
        },
        foregroundCommand: async () => (platform === 'win32' ? undefined : foregroundCommandOf(proc.pid, run)),
        onData: (sink) => void proc.onData(sink),
        onExit: (sink) => void proc.onExit((e) => sink(e.exitCode))
      }
    }
  }
}
