// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { spawn } from 'child_process'
import { logger } from '../platform/logger'
import { userShell } from '../platform/user-shell'

const slog = logger('shell-env')

export const MARK = '__SHANFLOW_ENV__'
const RESOLVE_TIMEOUT_MS = 20_000
const MAX_DUMP = 1 << 20

let cached: NodeJS.ProcessEnv | null = null
let reading: Promise<NodeJS.ProcessEnv> | null = null
const MAX_READS = 2
let failed = 0

const resolveShell = (): string => userShell().file

export function parseEnvDump(out: string): NodeJS.ProcessEnv {
  const start = out.indexOf(MARK)
  const end = out.lastIndexOf(MARK)
  if (start < 0 || end <= start) return {}
  const env: NodeJS.ProcessEnv = {}
  for (const line of out.slice(start + MARK.length, end).split('\n')) {
    const eq = line.indexOf('=')
    if (eq > 0) env[line.slice(0, eq)] = line.slice(eq + 1)
  }
  return env
}

export async function resolveLoginShellEnv(): Promise<NodeJS.ProcessEnv> {
  if (cached) return cached
  if (process.platform === 'win32') return (cached = process.env)
  reading ??= readLoginShellEnv().then((env) => {
    reading = null
    if (env !== process.env || ++failed >= MAX_READS) cached = env
    return env
  })
  return reading
}

function readLoginShellEnv(): Promise<NodeJS.ProcessEnv> {
  return new Promise<NodeJS.ProcessEnv>((resolve) => {
    let out = ''
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(resolveShell(), ['-ilc', `printf %s '${MARK}'; command env; printf %s '${MARK}'`], {
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true
      })
    } catch (e) {
      slog.warn(`login-shell env spawn failed, using process.env: ${String(e)}`)
      return resolve(process.env)
    }

    const timer = setTimeout(() => child.kill('SIGKILL'), RESOLVE_TIMEOUT_MS)
    timer.unref()
    child.stdout?.on('data', (d: Buffer) => {
      out += d.toString()
      if (out.length > MAX_DUMP) child.kill('SIGKILL')
    })
    child.on('error', (e) => {
      clearTimeout(timer)
      slog.warn(`login-shell env resolve errored, using process.env: ${e.message}`)
      resolve(process.env)
    })
    child.on('close', () => {
      clearTimeout(timer)
      const dumped = parseEnvDump(out)
      if (Object.keys(dumped).length) return resolve({ ...process.env, ...dumped })
      slog.warn('login-shell env read gave nothing (timed out?), using process.env')
      resolve(process.env)
    })
  })
}
