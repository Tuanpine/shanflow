// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createInterface } from 'node:readline'
import { logger } from '../../platform/logger'
import { spawnProcessGroup, type ProcessGroup } from '../../platform/process-group'
import type { LineTransport } from './rpc'
import type { CodexLaunchSpec, ServerExitStatus, SpawnedServer } from './supervisor'

const log = logger('codex/server')

const STDERR_LINES_PER_WINDOW = 50
const STDERR_WINDOW_MS = 10_000

export function spawnCodexServer(spec: CodexLaunchSpec): SpawnedServer {
  return new CodexServerProcess(spec)
}

class CodexServerProcess implements SpawnedServer {
  public readonly transport: LineTransport
  public readonly exited: Promise<ServerExitStatus>
  private readonly group: ProcessGroup
  private readonly closeListeners: Array<(err?: Error) => void> = []
  private readonly stderr = new RateLimitedStderr()

  public constructor(spec: CodexLaunchSpec) {
    this.group = spawnProcessGroup(spec.binary, spec.args, {
      cwd: spec.cwd,
      env: spec.env,
      onStderr: (chunk) => this.stderr.write(chunk)
    })
    const { child } = this.group
    child.stdin.on('error', (err) => log.debug(`stdin: ${err.message}`))
    const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })
    lines.on('close', () => this.fireClose())
    this.transport = {
      send: (line) => {
        if (child.stdin.writable) child.stdin.write(line + '\n')
      },
      onLine: (cb) => {
        lines.on('line', cb)
      },
      onClose: (cb) => {
        this.closeListeners.push(cb)
      }
    }
    this.exited = new Promise((resolve) => {
      child.once('exit', (code, signal) => resolve({ code, signal }))
      child.on('error', (err) => {
        log.error(`codex app-server process error: ${err.message}`)
        if (child.pid === undefined) {
          this.fireClose(err)
          resolve({ code: null, signal: null })
        }
      })
    })
  }

  public get pid(): number | undefined {
    return this.group.child.pid
  }

  public closeStdin(): void {
    this.group.child.stdin.end()
  }

  public kill(signal: NodeJS.Signals): void {
    this.group.killTree(signal)
  }

  private fireClose(err?: Error): void {
    for (const cb of this.closeListeners.splice(0)) cb(err)
  }
}

class RateLimitedStderr {
  private windowStartMs = 0
  private linesInWindow = 0
  private droppedLines = 0

  public write(chunk: string): void {
    for (const line of chunk.split('\n')) if (line.trim()) this.writeLine(line)
  }

  private writeLine(line: string): void {
    const now = Date.now()
    if (now - this.windowStartMs >= STDERR_WINDOW_MS) {
      if (this.droppedLines) log.debug(`(${this.droppedLines} stderr lines dropped)`)
      this.windowStartMs = now
      this.linesInWindow = 0
      this.droppedLines = 0
    }
    if (this.linesInWindow++ < STDERR_LINES_PER_WINDOW) log.debug(line)
    else this.droppedLines++
  }
}
