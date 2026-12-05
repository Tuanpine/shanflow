// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import type { BrowserToolContext } from '../../ports'
import { raceSignal } from '../abort'
import { pageSource } from '../cdp/page-reader'
import { browserError } from '../errors'
import { isLocalOrigin, parseUrl } from '../local-page'
import type { SiteGateDeps } from './site-gate'

const originOf = (url: string): string => {
  const origin = parseUrl(url)?.origin
  return origin && origin !== 'null' ? origin : 'this page'
}

export class ScriptGate {
  public constructor(private readonly deps: SiteGateDeps) {}

  public async admit(ctx: BrowserToolContext, url: string, code: string, signal: AbortSignal): Promise<void> {
    if (!this.localUrl(ctx.sessionId, url)) throw browserError.scriptLocalOnly(originOf(url))
    if (ctx.bypass) return
    const answer = await raceSignal(ctx.askScript({ host: pageSource(url), code }, signal), signal)
    if (answer === 'deny') throw browserError.scriptDeclined()
  }

  public localOrigin(page: BrowserPage, origin: string, frameUrl: string): boolean {
    if (origin === '://') return this.localUrl(page.sessionId, frameUrl)
    if (origin === 'file://') return page.url.startsWith('file:') && this.localUrl(page.sessionId, page.url)
    return isLocalOrigin(origin)
  }

  private localUrl(sessionId: string, url: string): boolean {
    const verdict = this.deps.verdict(sessionId, url)
    return verdict?.ok === true && verdict.host === null
  }
}
