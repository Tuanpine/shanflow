// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { net } from 'electron'
import type { UsageBatch } from '@shared/protocol'
import type { UsageSendResult, UsageTransport } from '../../ports'
import { ANALYTICS_POLICY } from '../usage-policy'

export type UsageFetch = (url: string, init: RequestInit) => Promise<Response>

const ROUTE = '/v1/usage/batches'

function outcome(status: number): UsageSendResult {
  if (status >= 200 && status < 300) return 'sent'
  return status >= 400 && status < 500 && status !== 429 ? 'reject' : 'retry'
}

export class HttpUsageTransport implements UsageTransport {
  private readonly baseUrl: string

  public constructor(
    baseUrl: string,
    private readonly fetcher: UsageFetch = (url, init) => net.fetch(url, init)
  ) {
    this.baseUrl = baseUrl.replace(/\/+$/, '')
  }

  public async send(batch: UsageBatch): Promise<UsageSendResult> {
    try {
      const res = await this.fetcher(this.baseUrl + ROUTE, {
        method: 'POST',
        credentials: 'omit',
        signal: AbortSignal.timeout(ANALYTICS_POLICY.requestTimeoutMs),
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(batch)
      })
      return outcome(res.status)
    } catch {
      return 'retry'
    }
  }
}
