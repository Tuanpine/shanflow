// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { spawn, type ChildProcessWithoutNullStreams } from 'child_process'
import type { StepProcess, StepSpawner, StepSpawnOptions } from './step-process'

const EXIT_GRACE_MS = 1_000

export class NodeStepSpawner implements StepSpawner {
  public constructor(private readonly platform: NodeJS.Platform = process.platform) {}

  public spawn(command: string, options: StepSpawnOptions): StepProcess {
    const child = spawn(command, {
      cwd: options.cwd,
      env: options.env,
      shell: true,
      detached: this.platform !== 'win32',
      windowsHide: true
    })
    return new NodeStepProcess(child, this.platform)
  }

  public launchDetached(command: string, options: StepSpawnOptions): void {
    const child = spawn(command, {
      cwd: options.cwd,
      env: options.env,
      shell: true,
      detached: true,
      windowsHide: true,
      stdio: 'ignore'
    })
    child.on('error', () => undefined)
    child.unref()
  }
}

class NodeStepProcess implements StepProcess {
  private readonly outputListeners: Array<(chunk: string) => void> = []
  private readonly settledListeners: Array<(exitCode: number | null) => void> = []
  private settled = false
  private graceTimer: NodeJS.Timeout | undefined

  public constructor(
    private readonly child: ChildProcessWithoutNullStreams,
    private readonly platform: NodeJS.Platform
  ) {
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8')
      stream.on('data', (chunk: string) => this.output(chunk))
    }
    child.stdin.on('error', () => undefined)
    child.on('error', (e) => this.output(`\n[spawn failed: ${e.message}]\n`))
    child.on('exit', (code) => this.startGrace(code))
    child.on('close', (code) => this.settle(child.pid === undefined ? null : code))
  }

  public onOutput(listener: (chunk: string) => void): void {
    this.outputListeners.push(listener)
  }

  public onSettled(listener: (exitCode: number | null) => void): void {
    this.settledListeners.push(listener)
  }

  public write(text: string): void {
    this.child.stdin.write(text)
  }

  public interrupt(): void {
    if (this.platform === 'win32') this.killTree()
    else this.signalGroup('SIGINT')
  }

  public killTree(): void {
    const pid = this.child.pid
    if (pid === undefined) return
    if (this.platform === 'win32') {
      spawn('taskkill', ['/pid', String(pid), '/T', '/F'], { windowsHide: true }).on('error', () =>
        this.child.kill()
      )
    } else if (!this.signalGroup('SIGKILL')) {
      this.child.kill('SIGKILL')
    }
  }

  private signalGroup(signal: NodeJS.Signals): boolean {
    if (this.child.pid === undefined) return false
    try {
      process.kill(-this.child.pid, signal)
      return true
    } catch {
      return false
    }
  }

  private output(chunk: string): void {
    if (this.settled) return
    for (const listener of this.outputListeners) listener(chunk)
  }

  private startGrace(code: number | null): void {
    this.graceTimer = setTimeout(() => this.settle(code), EXIT_GRACE_MS)
    this.graceTimer.unref()
  }

  private settle(code: number | null): void {
    if (this.settled) return
    this.settled = true
    clearTimeout(this.graceTimer)
    for (const listener of this.settledListeners) listener(code)
  }
}
