// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { logger } from '../../platform/logger'
import type { BinarySource } from '../env'
import { CodexUnavailableError } from '../errors'
import { CrashLoop } from '../../platform/crash-loop'
import { CODEX_TESTED_MAX, parseUserAgentVersion, versionAccepted, versionSkew, type VersionPolicy } from '../version'
import { OPT_OUT_NOTIFICATIONS } from './opt-out'
import type { InitializeParams } from './protocol/InitializeParams'
import type { ServerNotification } from './protocol/ServerNotification'
import { RpcConnection, type LineTransport, type ServerRequestHandler, type WireTap } from './rpc'
import { spawnCodexServer } from './spawn'

export interface CodexLaunchSpec {
  binary: string
  args: string[]
  env: Record<string, string>
  cwd: string
  source?: BinarySource | undefined
  version?: string | undefined
}

export interface ServerExitStatus {
  code: number | null
  signal: NodeJS.Signals | null
}

export interface SpawnedServer {
  readonly transport: LineTransport
  readonly pid: number | undefined
  closeStdin(): void
  kill(signal: NodeJS.Signals): void
  readonly exited: Promise<ServerExitStatus>
}

export interface ClientIdentity {
  name: string
  title: string
  version: string
}

export interface SupervisorDeps {
  resolveLaunch: () => Promise<CodexLaunchSpec>
  clientInfo: ClientIdentity
  versionPolicy: VersionPolicy
  onNotification: (n: ServerNotification) => void
  onServerRequest: ServerRequestHandler
  spawn?: ((spec: CodexLaunchSpec) => SpawnedServer) | undefined
  wireTap?: WireTap | undefined
  experimental?: (() => boolean) | undefined
}

export interface CodexServerHandle {
  readonly rpc: RpcConnection
  readonly pid: number | undefined
  readonly version: string
  readonly generation: number
  readonly binary?: string | undefined
  readonly source?: BinarySource | undefined
  readonly experimental?: boolean | undefined
}

export interface ServerExit {
  generation: number
  code: number | null
  signal: NodeJS.Signals | null
  phase: 'startup' | 'ready'
  crashed?: true
}

const STARTUP_RACE_EXIT_CODE = 1, STARTUP_EXIT_WAIT_MS = 1_000
const STOP_SIGTERM_AFTER_MS = 2_000
const STOP_SIGKILL_AFTER_MS = 4_000
const QUIT_GRACE_MS = 2_000
const RECYCLE_DRAIN_MS = 5_000
const noCommandsToEnd = (): Promise<void> => Promise.resolve()

interface LiveServer {
  readonly server: SpawnedServer
  readonly rpc: RpcConnection
  readonly generation: number
  phase: 'startup' | 'ready'
  stopRequested: boolean
  hasExited: boolean
}

class StartupExit extends Error {
  public constructor(public readonly status: ServerExitStatus) {
    super(`codex app-server exited during startup (code ${status.code}, signal ${status.signal})`)
  }
}

const log = logger('codex/supervisor')

export class CodexSupervisor {
  private handle: CodexServerHandle | undefined
  private starting: Promise<CodexServerHandle> | undefined
  private recycling: Promise<void> | undefined
  private live: LiveServer | undefined
  private generation = 0
  private readonly exitListeners = new Set<(e: ServerExit) => void>()
  private readonly crashes = new CrashLoop('codex app-server', 'codex/supervisor')
  private launchedVersion: string | undefined
  private disposed = false

  public constructor(private readonly deps: SupervisorDeps) {}

  public ensure(): Promise<CodexServerHandle> {
    if (this.disposed) return Promise.reject(shuttingDown())
    if (this.recycling) return this.recycling.then(() => this.ensure())
    if (this.handle) return Promise.resolve(this.handle)
    if (this.crashes.cooling()) {
      return Promise.reject(new CodexUnavailableError('crash-loop', 'codex app-server keeps exiting'))
    }
    this.starting ??= this.start().finally(() => {
      this.starting = undefined
    })
    return this.starting
  }

  public current(): CodexServerHandle | undefined {
    return this.handle
  }

  public onExit(listener: (e: ServerExit) => void): () => void {
    this.exitListeners.add(listener)
    return () => this.exitListeners.delete(listener)
  }

  public dispose(beforeKill: (pid: number) => Promise<void> = noCommandsToEnd): Promise<void> | undefined {
    if (this.disposed) return undefined
    this.disposed = true
    return this.live && !this.live.hasExited ? this.quit(this.live, beforeKill) : undefined
  }

  public recycle(beforeKill: (pid: number) => Promise<void> = noCommandsToEnd): Promise<void> {
    this.recycling ??= this.restart(beforeKill).finally(() => (this.recycling = undefined))
    return this.recycling
  }

  public resetCooldown(): void {
    this.crashes.reset()
  }

  private async restart(beforeKill: (pid: number) => Promise<void>): Promise<void> {
    await this.starting?.catch(() => undefined)
    const live = this.live
    if (!live || live.hasExited || this.disposed) return
    await live.rpc.drained(RECYCLE_DRAIN_MS)
    log.info(`recycling codex app-server generation ${live.generation}`)
    await this.quit(live, beforeKill)
    await exitWithin(live.server, QUIT_GRACE_MS)
    this.resetCooldown()
  }

  private async quit(live: LiveServer, beforeKill: (pid: number) => Promise<void>): Promise<void> {
    live.stopRequested = true
    live.server.closeStdin()
    live.server.kill('SIGTERM')
    if (await exitWithin(live.server, QUIT_GRACE_MS)) return
    log.warn(`codex app-server outlived stdin EOF and SIGTERM by ${QUIT_GRACE_MS} ms: ending its commands, then SIGKILL`)
    const pid = live.server.pid
    if (pid !== undefined) await beforeKill(pid).catch((err: unknown) => log.warn(`ending its commands failed: ${String(err)}`))
    live.server.kill('SIGKILL')
  }

  private async start(): Promise<CodexServerHandle> {
    const spec = await this.deps.resolveLaunch()
    this.checkLaunch(spec)
    try {
      return await this.launch(spec)
    } catch (err) {
      if (!this.isStartupRace(err)) throw toUnavailable(err)
      log.warn('codex app-server exited 1 during startup; retrying once')
      return this.launch(spec).catch((retryErr: unknown) => Promise.reject(toUnavailable(retryErr)))
    }
  }

  private async launch(spec: CodexLaunchSpec): Promise<CodexServerHandle> {
    if (this.disposed) throw shuttingDown()
    const live = this.spawnLive(spec)
    const experimental = this.deps.experimental?.() === true
    try {
      const init = await live.rpc.request('initialize', this.initializeParams(experimental))
      const version = this.acceptedVersion(init.userAgent, spec)
      if (this.disposed) throw shuttingDown()
      live.rpc.notify('initialized')
      live.phase = 'ready'
      const { binary, source } = spec, flags = experimental ? { experimental } : {}
      this.handle = { rpc: live.rpc, pid: live.server.pid, version, generation: live.generation, binary, source, ...flags }
      const facts = `pid ${live.server.pid}, generation ${live.generation}, tested ${CODEX_TESTED_MAX}, skew ${versionSkew(version)}`
      log.info(`codex app-server ${version} ready (${facts})`)
      return this.handle
    } catch (err) {
      throw await this.abortStartup(live, err)
    }
  }

  private spawnLive(spec: CodexLaunchSpec): LiveServer {
    const server = (this.deps.spawn ?? spawnCodexServer)(spec)
    const rpc = new RpcConnection(server.transport, { wireTap: this.deps.wireTap })
    rpc.setServerRequestHandler(this.deps.onServerRequest)
    rpc.onNotification(this.deps.onNotification)
    const generation = ++this.generation
    const live: LiveServer = { server, rpc, generation, phase: 'startup', stopRequested: false, hasExited: false }
    this.live = live
    void server.exited.then((status) => this.onServerExit(live, status))
    return live
  }

  private initializeParams(experimental: boolean): InitializeParams {
    return {
      clientInfo: { ...this.deps.clientInfo },
      capabilities: {
        experimentalApi: experimental,
        requestAttestation: false,
        optOutNotificationMethods: [...OPT_OUT_NOTIFICATIONS]
      }
    }
  }

  private acceptedVersion(userAgent: string, spec: CodexLaunchSpec): string {
    const version = parseUserAgentVersion(userAgent)
    if (!version || !versionAccepted(version, this.deps.versionPolicy)) {
      throw new CodexUnavailableError('version', version ?? userAgent, { path: spec.binary, source: spec.source })
    }
    const skew = versionSkew(version)
    if (skew > 0) log.warn(`codex ${version} is newer than tested ${CODEX_TESTED_MAX} (skew ${skew}); running it`)
    return version
  }

  private async abortStartup(live: LiveServer, err: unknown): Promise<unknown> {
    if (err instanceof CodexUnavailableError) {
      this.stopServer(live)
      return err
    }
    const status = await exitWithin(live.server, STARTUP_EXIT_WAIT_MS)
    if (status) return new StartupExit(status)
    this.stopServer(live)
    return err
  }

  private isStartupRace(err: unknown): boolean {
    return !this.disposed && err instanceof StartupExit && err.status.code === STARTUP_RACE_EXIT_CODE
  }

  private stopServer(live: LiveServer): void {
    if (live.stopRequested || live.hasExited) return
    live.stopRequested = true
    live.server.closeStdin()
    const escalate = (signal: NodeJS.Signals): void => {
      if (!live.hasExited) live.server.kill(signal)
    }
    setTimeout(() => escalate('SIGTERM'), STOP_SIGTERM_AFTER_MS).unref()
    setTimeout(() => escalate('SIGKILL'), STOP_SIGKILL_AFTER_MS).unref()
  }

  private onServerExit(live: LiveServer, status: ServerExitStatus): void {
    live.hasExited = true
    live.rpc.close(new Error(`codex app-server exited (code ${status.code}, signal ${status.signal})`))
    if (this.live === live) this.live = undefined
    if (this.handle?.generation === live.generation) this.handle = undefined
    if (!live.stopRequested) this.crashes.record(status.code, status.signal)
    const crashed = live.stopRequested ? {} : ({ crashed: true } as const)
    const exit: ServerExit = { generation: live.generation, code: status.code, signal: status.signal, phase: live.phase, ...crashed }
    for (const listener of [...this.exitListeners]) listener(exit)
  }

  private checkLaunch(spec: CodexLaunchSpec): void {
    const { version, binary, source } = spec
    if (version === undefined || version === 'unknown') return
    if (!versionAccepted(version, this.deps.versionPolicy)) throw new CodexUnavailableError('version', version, { path: binary, source })
    const before = this.launchedVersion
    if (before !== undefined && version !== before) log.info(`codex binary changed under the app: ${before} → ${version}`)
    this.launchedVersion = version
  }
}

const shuttingDown = (): CodexUnavailableError => new CodexUnavailableError('spawn-failed', 'the Codex engine is shutting down')

function toUnavailable(err: unknown): CodexUnavailableError {
  if (err instanceof CodexUnavailableError) return err
  return new CodexUnavailableError('spawn-failed', err instanceof Error ? err.message : String(err))
}

async function exitWithin(server: SpawnedServer, waitMs: number): Promise<ServerExitStatus | undefined> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<undefined>((resolve) => {
    timer = setTimeout(() => resolve(undefined), waitMs)
  })
  try {
    return await Promise.race([server.exited, timeout])
  } finally {
    clearTimeout(timer)
  }
}
