// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { raceSignal, withTimeout } from '../abort'
import { BrowserToolError, browserError } from '../errors'
import type { CdpChannel, GuestHandle } from '../guest-driver'
import { outsideHost } from '../local-page'

export interface Cdp {
  send<T>(method: string, params?: object): Promise<T>
}

export const CDP_TIMEOUT_MS = 30_000

const ENABLES: ReadonlyArray<readonly [string, object?]> = [
  ['Page.enable'],
  ['DOM.enable'],
  ['Accessibility.enable'],
  ['Emulation.setFocusEmulationEnabled', { enabled: true }]
]

interface Held {
  sessionId: string
  handle: GuestHandle
  off: () => void
}

export type DialogDismissed = (pageId: string, type: string, message: string) => void

interface DialogOpening {
  type: string
  message: string
  url: string
}

export function unlessRefused<T>(work: Promise<T>): Promise<T | undefined> {
  return work.catch((e: unknown) => {
    if (e instanceof BrowserToolError) throw e
    return undefined
  })
}

export function boundCdp(channel: CdpChannel, signal: AbortSignal): Cdp {
  return {
    send: <T>(method: string, params?: object): Promise<T> =>
      raceSignal(
        withTimeout(channel.send<T>(method, params), CDP_TIMEOUT_MS, () => Promise.reject(browserError.cdpTimeout())),
        signal
      )
  }
}

export class CdpLease {
  private readonly held = new Map<string, Held>()

  public constructor(private readonly dismissed: DialogDismissed) {}

  public async acquire(pageId: string, sessionId: string, handle: GuestHandle, signal: AbortSignal): Promise<void> {
    const held = this.held.get(pageId)
    if (held?.handle === handle && handle.cdp.attachedNow()) return
    if (held) this.release(pageId)
    if (handle.cdp.attachedNow()) throw browserError.userTookControl(pageId)
    handle.cdp.attach()
    const off = answerDialogs(handle.cdp, (type, message) => this.dismissed(pageId, type, message))
    const cdp = boundCdp(handle.cdp, signal)
    try {
      for (const [method, params] of ENABLES) await cdp.send(method, params)
    } catch (e) {
      off()
      handle.cdp.detach()
      throw e
    }
    this.held.set(pageId, { sessionId, handle, off })
  }

  public release(pageId: string): void {
    const held = this.held.get(pageId)
    if (!held) return
    this.held.delete(pageId)
    held.off()
    if (held.handle.cdp.attachedNow()) held.handle.cdp.detach()
  }

  public releaseSession(sessionId: string): void {
    for (const [pageId, held] of this.held) if (held.sessionId === sessionId) this.release(pageId)
  }
}

function answerDialogs(channel: CdpChannel, dismissed: (type: string, message: string) => void): () => void {
  return channel.onEvent((method, params) => {
    if (method !== 'Page.javascriptDialogOpening') return
    const { type, message, url } = params as DialogOpening
    const accept = type === 'alert' || outsideHost(url) === null
    channel.send('Page.handleJavaScriptDialog', { accept }).catch(() => {})
    if (!accept) dismissed(type, message)
  })
}
