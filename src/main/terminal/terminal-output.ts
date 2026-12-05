// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PtyData, TerminalBacklog } from '../../shared/protocol'
import type { PtyProcess } from '../ports'

export interface TerminalHost {
  emit(msg: PtyData): boolean
  roster?(sessionId: string): void
}

const FLUSH_MS = 16
const BACKLOG_CHARS = 256 * 1024
const PAUSE_ABOVE = 200_000
const RESUME_BELOW = 20_000
const STALL_MS = 5000

export class TerminalOutput {
  private pending = ''
  private timer: NodeJS.Timeout | null = null
  private tail = ''
  private seq = 0
  private unacked = 0
  private attached = false
  private stalledSince: number | null = null
  private lastOutputAt = 0

  public constructor(
    private readonly terminalId: string,
    private readonly pty: PtyProcess,
    private readonly host: TerminalHost
  ) {}

  public push(data: string): void {
    this.lastOutputAt = Date.now()
    this.pending += data
    if (this.timer) return
    this.timer = setTimeout(() => this.flush(), FLUSH_MS)
    this.timer.unref?.()
  }

  public flush(): void {
    this.clearTimer()
    if (!this.pending) return
    const data = this.pending
    this.pending = ''
    this.tail = (this.tail + data).slice(-BACKLOG_CHARS)
    this.seq++
    const delivered = this.host.emit({ terminalId: this.terminalId, kind: 'data', data, seq: this.seq })
    if (!delivered || !this.attached) return
    this.unacked += data.length
    if (this.unacked > PAUSE_ABOVE && this.stalledSince === null) {
      this.stalledSince = Date.now()
      this.pty.pause()
    }
  }

  public printedWithin(ms: number, now: number): boolean {
    return now - this.lastOutputAt < ms
  }

  public ack(chars: number): void {
    this.unacked = Math.max(0, this.unacked - chars)
    if (this.stalledSince !== null) this.stalledSince = Date.now()
    if (this.unacked < RESUME_BELOW) this.resume()
  }

  public detach(): void {
    this.attached = false
    this.release()
  }

  public checkStall(now: number): void {
    if (this.stalledSince !== null && now - this.stalledSince > STALL_MS) this.release()
  }

  public attach(): TerminalBacklog {
    this.attached = true
    return { data: this.tail, seq: this.seq }
  }

  public snapshot(): string {
    return (this.tail + this.pending).slice(-BACKLOG_CHARS)
  }

  public dispose(): void {
    this.clearTimer()
    this.resume()
  }

  private release(): void {
    this.unacked = 0
    this.resume()
  }

  private resume(): void {
    if (this.stalledSince === null) return
    this.stalledSince = null
    this.pty.resume()
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
  }
}
