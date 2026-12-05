// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'child_process'
import { resolveLoginShellEnv } from '../../boot/shell-env'

export interface GitRun {
  ok: boolean
  stdout: string
  stderr: string
}

const MAX_BUFFER = 32 * 1024 * 1024
export const DIAG_TIMEOUT_MS = 20_000
export const NET_TIMEOUT_MS = 10 * 60_000
const BATCH = ['-o', 'BatchMode=yes']

export interface RunOpts {
  input?: string
  timeoutMs?: number
}

export function runTool(
  cmd: string,
  args: string[],
  opts: RunOpts & { cwd: string; env: NodeJS.ProcessEnv }
): Promise<GitRun> {
  const { cwd, env } = opts
  return new Promise((resolve) => {
    const child = execFile(
      cmd,
      args,
      { cwd, env, windowsHide: true, maxBuffer: MAX_BUFFER, timeout: opts.timeoutMs ?? 0, encoding: 'utf8' },
      (err, stdout, stderr) => {
        const errText = String(stderr ?? '') + (err?.killed ? '\nfatal: operation timed out' : '')
        resolve({ ok: !err, stdout: String(stdout ?? ''), stderr: err && !errText ? err.message : errText })
      }
    )
    child.stdin?.on('error', () => {})
    child.stdin?.end(opts.input ?? '')
  })
}

export const gitNet = (cwd: string, args: string[], env: NodeJS.ProcessEnv, opts: RunOpts = {}): Promise<GitRun> =>
  runTool('git', args, { ...opts, cwd, env })

export async function gitRead(cwd: string, args: string[]): Promise<string | null> {
  const r = await gitNet(cwd, args, process.env)
  return r.ok ? r.stdout.trim() : null
}

function firstWord(cmd: string): string {
  const s = cmd.trim()
  if (s.startsWith('"') || s.startsWith("'")) {
    const end = s.indexOf(s[0]!, 1)
    return end > 0 ? s.slice(1, end) : s.slice(1)
  }
  return s.split(/\s+/, 1)[0] ?? ''
}

const isOpenSsh = (cmd: string): boolean => /(^|[\\/])ssh(\.exe)?$/i.test(firstWord(cmd))

export async function sshBase(cwd: string, env: NodeJS.ProcessEnv): Promise<string | null> {
  const fromEnv = env.GIT_SSH_COMMAND?.trim()
  const configured = fromEnv || (await gitNet(cwd, ['config', '--get', 'core.sshCommand'], env)).stdout.trim()
  if (configured) return isOpenSsh(configured) ? configured : null
  if (env.GIT_SSH) return null
  return 'ssh'
}

export const withSshOptions = (base: string, opts: string[]): string => [base, ...opts].join(' ')

export async function toolEnv(): Promise<NodeJS.ProcessEnv> {
  const env: NodeJS.ProcessEnv = { ...process.env, LC_ALL: 'C' }
  const login = await resolveLoginShellEnv()
  if (login.PATH) env.PATH = login.PATH
  return env
}

export async function netEnv(
  cwd: string,
  opts: { sshOptions?: string[]; extra?: Record<string, string> } = {}
): Promise<NodeJS.ProcessEnv> {
  const env = await toolEnv()
  delete env.GIT_ASKPASS
  delete env.SSH_ASKPASS
  env.GIT_TERMINAL_PROMPT = '0'
  const base = await sshBase(cwd, env)
  const sshOpts = opts.sshOptions ?? BATCH
  if (base && sshOpts.length) env.GIT_SSH_COMMAND = withSshOptions(base, sshOpts)
  return { ...env, ...opts.extra }
}
