// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import type { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js'
import type { AppToolEndpoint, AppToolHost, AppToolLease, AppToolServer } from '../ports/app-tool-host'
import { logger } from '../platform/logger'
import { guard } from './guard'
import { LeaseBook } from './leases'
import { openMcpSession, refusalsOf, type McpLease } from './mcp-session'

const log = logger('app-mcp')

const portOf = (server: http.Server): number => (server.address() as AddressInfo).port

const pathOf = (server: string): string => `/mcp/${server}`

const endpointAt = (port: number, path: string, token: string): AppToolEndpoint => ({
  url: `http://127.0.0.1:${port}${path}`,
  headers: { Authorization: `Bearer ${token}` }
})

export class AppMcpHost implements AppToolHost {
  private readonly served = new Map<string, AppToolServer>()
  private readonly leases = new LeaseBook<StreamableHTTPServerTransport>()
  private listener: Promise<http.Server> | undefined

  public serve(server: AppToolServer): void {
    this.served.set(pathOf(server.name), server)
  }

  public async lease(sessionId: string): Promise<AppToolLease> {
    const port = portOf(await this.listen())
    const [main = ''] = this.served.keys()
    return this.leases.mint(
      sessionId,
      (token) => endpointAt(port, main, token),
      (token, server) => (this.served.has(pathOf(server)) ? endpointAt(port, pathOf(server), token) : undefined)
    )
  }

  public revokeSession(sessionId: string): void {
    this.leases.revokeSession(sessionId)
  }

  public async close(): Promise<void> {
    this.leases.revokeAll()
    const server = await this.listener?.catch(() => undefined)
    this.listener = undefined
    if (server === undefined) return
    server.closeAllConnections()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }

  private listen(): Promise<http.Server> {
    if (this.listener) return this.listener
    this.listener = new Promise<http.Server>((resolve, reject) => {
      const server = http.createServer((req, res) => void this.route(server, req, res))
      server.once('error', reject)
      server.listen(0, '127.0.0.1', () => resolve(server))
    })
    this.listener.catch((err: unknown) => log.error(`App-MCP listener can't bind on 127.0.0.1: ${String(err)}`))
    return this.listener
  }

  private async route(server: http.Server, req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
    const verdict = guard<McpLease, AppToolServer>(req, {
      port: portOf(server),
      served: this.served,
      find: (bearer) => this.leases.find(bearer),
      unavailable: (served) => refusalsOf(served).detached
    })
    if ('status' in verdict) {
      log.debug(`refused ${req.method} ${req.url}: ${verdict.status}, ${verdict.reason}`)
      return void res.writeHead(verdict.status, { 'content-type': 'text/plain' }).end(verdict.body)
    }
    const sid = req.headers['mcp-session-id']
    const session = typeof sid === 'string' ? verdict.lease.sessions.get(sid) : await openMcpSession(verdict.lease, verdict.served)
    if (session === undefined) {
      log.debug(`refused ${req.method} ${req.url}: 404, an unknown MCP session on ${verdict.lease.tag}`)
      return void res.writeHead(404, { 'content-type': 'text/plain' }).end('Session not found.')
    }
    const at = Date.now()
    res.once('close', () => log.debug(`${req.method} ${req.url} on ${verdict.lease.tag}: ${res.statusCode} after ${Date.now() - at} ms`))
    try {
      await session.handleRequest(req, res)
    } catch (err) {
      log.warn(`App-MCP request failed on ${verdict.lease.tag}: ${String(err)}`)
      if (!res.headersSent) res.writeHead(500).end()
    }
  }
}
