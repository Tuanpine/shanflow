// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import http from 'node:http'
import https from 'node:https'
import { randomBytes } from 'node:crypto'
import type { ProviderId, ProviderSettingsMap } from '@shared/protocol'
import { PROVIDERS, effectiveBaseUrl, isSecureUpstream, parseProviderModel } from '@shared/providers'
import { anthropicErrorBody, openAiErrorMessage, openAiToAnthropicResponse } from './translate/response'
import { anthropicToOpenAiRequest } from './translate/request'
import { OpenAiToAnthropicStream } from './translate/stream'
import { estimateInputTokens } from './translate/tokens'
import type { AnthropicRequest } from './translate/wire'
import { redactSecrets } from './keys'
import { logger } from '../platform/logger'

const plog = logger('provider/proxy')

export interface ProxyDeps {
  getKey(provider: ProviderId): string | undefined
  providerSettings(): ProviderSettingsMap
  secrets(): string[]
}

interface SessionRoute {
  provider: ProviderId
  model: string
  small?: string | undefined
}

const MESSAGES_PATH = '/v1/messages'
const COUNT_TOKENS_PATH = '/v1/messages/count_tokens'
const FORWARD_HEADERS = ['anthropic-version', 'anthropic-beta', 'accept']

export class ProviderProxy {
  private server: http.Server | null = null
  private port: number | null = null
  private routes = new Map<string, SessionRoute>()
  private tokenBySession = new Map<string, string>()

  constructor(private deps: ProxyDeps) {}

  get url(): string | null {
    return this.port ? `http://127.0.0.1:${this.port}` : null
  }

  async start(): Promise<string> {
    if (this.url) return this.url
    this.server = http.createServer((req, res) => this.handle(req, res))
    await new Promise<void>((resolve, reject) => {
      this.server!.once('error', reject)
      this.server!.listen(0, '127.0.0.1', () => resolve())
    })
    const addr = this.server.address()
    this.port = typeof addr === 'object' && addr ? addr.port : null
    plog.info(`provider proxy listening on 127.0.0.1:${this.port}`)
    return this.url!
  }

  stop(): void {
    this.server?.close()
    this.server = null
    this.port = null
    this.routes.clear()
    this.tokenBySession.clear()
  }

  registerSession(sessionId: string, route: SessionRoute): string {
    let token = this.tokenBySession.get(sessionId)
    if (!token) {
      token = `cc-loopback-${randomBytes(24).toString('hex')}`
      this.tokenBySession.set(sessionId, token)
    }
    this.routes.set(token, route)
    return token
  }

  releaseSession(sessionId: string): void {
    const token = this.tokenBySession.get(sessionId)
    if (!token) return
    this.tokenBySession.delete(sessionId)
    this.routes.delete(token)
  }

  private log(line: string): void {
    plog.info(redactSecrets(line, this.deps.secrets()))
  }

  private fail(res: http.ServerResponse, status: number, message: string): void {
    if (!res.headersSent) {
      res.writeHead(status, { 'content-type': 'application/json' })
    }
    res.end(JSON.stringify(anthropicErrorBody(status, message)))
  }

  private handle(req: http.IncomingMessage, res: http.ServerResponse): void {
    const path = (req.url ?? '/').split('?')[0]
    if (path === '/' && (req.method === 'HEAD' || req.method === 'GET')) {
      res.writeHead(200).end()
      return
    }
    if (req.method !== 'POST' || (path !== MESSAGES_PATH && path !== COUNT_TOKENS_PATH)) {
      this.fail(res, 404, `Unsupported endpoint for the provider proxy: ${req.method} ${path}`)
      return
    }
    const route = this.routes.get(bearerOf(req))
    if (!route) {
      this.fail(res, 401, 'Unknown loopback token — the session is no longer registered with the provider proxy.')
      return
    }
    const chunks: Buffer[] = []
    req.on('data', (c: Buffer) => chunks.push(c))
    req.on('end', () => {
      let body: AnthropicRequest
      try {
        body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as AnthropicRequest
      } catch {
        this.fail(res, 400, 'Request body is not valid JSON.')
        return
      }
      try {
        this.route(req, res, path, body, route)
      } catch (e) {
        this.fail(res, 500, `Provider proxy failure: ${e instanceof Error ? e.message : String(e)}`)
      }
    })
  }

  private route(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    path: string,
    body: AnthropicRequest,
    session: SessionRoute
  ): void {
    const parsed = parseProviderModel(body.model)
    const provider = parsed.provider ?? session.provider
    const bareModel = parsed.provider ? parsed.model : (session.small ?? session.model)
    const def = PROVIDERS[provider]
    const key = this.deps.getKey(provider)
    if (!key && def.keyRequired) {
      this.fail(res, 401, `No API key stored for ${def.label} — add one in Settings → Claude.`)
      return
    }
    const psettings = this.deps.providerSettings()[provider]
    const base = effectiveBaseUrl(def, psettings)
    if (!isSecureUpstream(base) && !psettings?.allowInsecureHost) {
      this.fail(
        res,
        400,
        `${def.label} host is a remote http:// endpoint — turn on “Allow insecure http” for ${def.label} in Settings → Claude to send your key in plaintext, or use https://.`
      )
      return
    }
    this.log(`route ${provider} ${path === COUNT_TOKENS_PATH ? 'count_tokens' : 'messages'} model=${bareModel}`)
    if (def.wire === 'anthropic')
      this.forwardAnthropic(req, res, path, body, bareModel, base, key, def.authHeader ?? 'both')
    else this.forwardOpenAi(res, path, body, bareModel, base, key!, provider)
  }

  private forwardAnthropic(
    req: http.IncomingMessage,
    res: http.ServerResponse,
    path: string,
    body: AnthropicRequest,
    bareModel: string,
    base: string,
    key: string | undefined,
    authHeader: 'both' | 'x-api-key' | 'bearer'
  ): void {
    const payload = JSON.stringify({ ...body, model: bareModel })
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    for (const h of FORWARD_HEADERS) {
      const v = req.headers[h]
      if (typeof v === 'string') headers[h] = v
    }
    if (key) {
      if (authHeader !== 'x-api-key') headers['authorization'] = `Bearer ${key}`
      if (authHeader !== 'bearer') headers['x-api-key'] = key
    }
    const isCount = path === COUNT_TOKENS_PATH
    const ureq = this.upstreamRequest(`${base}${path}`, headers, (ures) => {
      ures.on('error', (e) => {
        if (res.headersSent) res.destroy(e)
        else this.fail(res, 502, `Upstream stream error: ${e.message}`)
        ureq.destroy()
      })
      if (isCount && [404, 405, 501].includes(ures.statusCode ?? 0)) {
        ures.resume()
        this.log(`count_tokens unsupported upstream (${ures.statusCode}) → local estimate`)
        res.writeHead(200, { 'content-type': 'application/json' })
        res.end(JSON.stringify({ input_tokens: estimateInputTokens(body) }))
        return
      }
      res.writeHead(ures.statusCode ?? 502, {
        'content-type': ures.headers['content-type'] ?? 'application/json'
      })
      ures.pipe(res)
    })
    res.on('error', () => ureq.destroy())
    ureq.on('error', (e) => this.fail(res, 502, `Upstream unreachable: ${e.message}`))
    ureq.end(payload)
  }

  private forwardOpenAi(
    res: http.ServerResponse,
    path: string,
    body: AnthropicRequest,
    bareModel: string,
    base: string,
    key: string,
    provider: ProviderId
  ): void {
    if (path === COUNT_TOKENS_PATH) {
      res.writeHead(200, { 'content-type': 'application/json' })
      res.end(JSON.stringify({ input_tokens: estimateInputTokens(body) }))
      return
    }
    const openAiReq = anthropicToOpenAiRequest(body, {
      model: bareModel,
      maxTokensParam: provider === 'gemini' ? 'max_tokens' : 'max_completion_tokens'
    })
    const headers = { 'content-type': 'application/json', authorization: `Bearer ${key}` }
    const ureq = this.upstreamRequest(`${base}/chat/completions`, headers, (ures) => {
      const status = ures.statusCode ?? 502
      if (status < 200 || status >= 300) {
        buffered(ures).then((raw) => {
          this.log(`tier-b upstream error ${status}`)
          this.fail(res, status, openAiErrorMessage(raw))
        })
        return
      }
      if (body.stream) {
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache' })
        const remit = new OpenAiToAnthropicStream(body.model, (frame) => res.write(frame))
        ures.setEncoding('utf8')
        ures.on('data', (d: string) => remit.push(d))
        let ended = false
        const finish = (): void => {
          if (ended) return
          ended = true
          remit.end()
          res.end()
        }
        ures.on('end', finish)
        ures.on('error', () => {
          finish()
          ureq.destroy()
        })
      } else {
        buffered(ures).then((raw) => {
          try {
            res.writeHead(200, { 'content-type': 'application/json' })
            res.end(JSON.stringify(openAiToAnthropicResponse(JSON.parse(raw), body.model)))
          } catch (e) {
            this.fail(res, 502, `Untranslatable upstream response: ${e instanceof Error ? e.message : e}`)
          }
        })
      }
    })
    res.on('error', () => ureq.destroy())
    ureq.on('error', (e) => this.fail(res, 502, `Upstream unreachable: ${e.message}`))
    ureq.end(JSON.stringify(openAiReq))
  }

  private upstreamRequest(
    url: string,
    headers: Record<string, string>,
    onResponse: (res: http.IncomingMessage) => void
  ): http.ClientRequest {
    const target = new URL(url)
    const mod = target.protocol === 'https:' ? https : http
    return mod.request(target, { method: 'POST', headers }, onResponse)
  }
}

function bearerOf(req: http.IncomingMessage): string {
  const auth = req.headers['authorization']
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) return auth.slice(7)
  const apiKey = req.headers['x-api-key']
  return typeof apiKey === 'string' ? apiKey : ''
}

function buffered(stream: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    const chunks: Buffer[] = []
    stream.on('data', (c: Buffer) => chunks.push(c))
    stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')))
    stream.on('error', () => resolve(''))
  })
}
