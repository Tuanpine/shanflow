// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomBytes } from 'node:crypto'
import type { AppToolEndpoint, AppToolLease, CallerCheck } from '../ports/app-tool-host'
import { sameToken, tokenTag } from './guard'

export interface LeaseSession {
  close(): Promise<void>
}

export interface LeaseEndpoints {
  readonly main: AppToolEndpoint
  of(server: string): AppToolEndpoint | undefined
}

export type ServerEndpointOf = (token: string, server: string) => AppToolEndpoint | undefined

export class Lease<S extends LeaseSession> implements AppToolLease {
  public readonly sessions = new Map<string, S>()
  public readonly tag: string
  private runId: string | undefined
  private check: CallerCheck | undefined
  private hidden: ReadonlySet<string> = new Set()

  public constructor(
    public readonly sessionId: string,
    private readonly token: string,
    private readonly endpoints: LeaseEndpoints,
    private readonly onRevoke: (lease: Lease<S>) => void
  ) {
    this.tag = tokenTag(token)
  }

  public get endpoint(): AppToolEndpoint {
    return this.endpoints.main
  }

  public endpointFor(server: string): AppToolEndpoint | undefined {
    return this.endpoints.of(server)
  }

  public matches(bearer: string): boolean {
    return sameToken(this.token, bearer)
  }

  public attach(runId: string): void {
    this.runId = runId
  }

  public detach(runId: string): void {
    if (this.runId === runId) this.runId = undefined
  }

  public attached(): boolean {
    return this.runId !== undefined
  }

  public admit(check: CallerCheck): void {
    this.check = check
  }

  public admits(meta: Readonly<Record<string, unknown>> | undefined): boolean {
    return this.check?.(meta) === true
  }

  public hide(tools: readonly string[]): void {
    this.hidden = new Set(tools)
  }

  public hides(tool: string): boolean {
    return this.hidden.has(tool)
  }

  public revoke(): void {
    this.onRevoke(this)
    for (const session of this.sessions.values()) void session.close()
    this.sessions.clear()
  }
}

export class LeaseBook<S extends LeaseSession> {
  private readonly live = new Set<Lease<S>>()

  public mint(sessionId: string, endpointOf: (token: string) => AppToolEndpoint, serverEndpointOf: ServerEndpointOf = () => undefined): Lease<S> {
    const token = randomBytes(32).toString('base64url')
    const endpoints = { main: endpointOf(token), of: (server: string) => serverEndpointOf(token, server) }
    const lease = new Lease<S>(sessionId, token, endpoints, (l) => this.live.delete(l))
    this.live.add(lease)
    return lease
  }

  public find(bearer: string): Lease<S> | undefined {
    return [...this.live].find((lease) => lease.matches(bearer))
  }

  public revokeSession(sessionId: string): void {
    for (const lease of [...this.live]) if (lease.sessionId === sessionId) lease.revoke()
  }

  public revokeAll(): void {
    for (const lease of [...this.live]) lease.revoke()
  }
}
