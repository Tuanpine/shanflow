// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { SECRET_NAME, redactUrl } from '@shared/redact-url'
import { parseUrl } from '../local-page'

export interface RequestEnd {
  webContentsId?: number
  url: string
  method: string
  resourceType: string
  statusCode?: number
  statusLine?: string
  responseHeaders?: Record<string, string[]>
}

export type TrafficResult = { code: number; line: string } | { error: string }

export interface TrafficRow {
  id: string
  method: string
  url: string
  type: string
  result: TrafficResult
  headers: ReadonlyArray<readonly [string, string]>
}

interface Ring {
  site: string | undefined
  next: number
  rows: TrafficRow[]
}

const RING_ROWS = 500
const DROPPED = new Set(['cookie', 'set-cookie', 'authorization', 'proxy-authorization'])
const URL_VALUED = new Set(['location', 'content-location', 'refresh', 'link'])

export class NetworkLog {
  private readonly rings = new Map<number, Ring>()

  public completed(d: RequestEnd): void {
    this.add(d, { code: d.statusCode ?? 0, line: d.statusLine ?? '' }, redactHeaders(d.responseHeaders ?? {}))
  }

  public failed(d: RequestEnd & { error: string }): void {
    this.add(d, { error: d.error }, [])
  }

  public committed(webContentsId: number, url: string): void {
    const ring = this.ring(webContentsId)
    const site = hostnameOf(url)
    if (ring.site !== undefined && ring.site !== site) {
      ring.rows = ring.rows.filter((r) => r.type === 'mainFrame' && hostnameOf(r.url) === site)
    }
    ring.site = site
  }

  public rows(webContentsId: number): readonly TrafficRow[] {
    return this.rings.get(webContentsId)?.rows ?? []
  }

  public forget(webContentsId: number): void {
    this.rings.delete(webContentsId)
  }

  private add(d: RequestEnd, result: TrafficResult, headers: TrafficRow['headers']): void {
    const id = d.webContentsId ?? -1
    if (id < 0) return
    const ring = this.ring(id)
    ring.rows.push({ id: `r${++ring.next}`, method: d.method, url: redactUrl(d.url), type: d.resourceType, result, headers })
    if (ring.rows.length > RING_ROWS) ring.rows.shift()
  }

  private ring(webContentsId: number): Ring {
    let ring = this.rings.get(webContentsId)
    if (!ring) {
      ring = { site: undefined, next: 0, rows: [] }
      this.rings.set(webContentsId, ring)
    }
    return ring
  }
}

function redactHeaders(headers: Record<string, string[]>): Array<readonly [string, string]> {
  return Object.entries(headers).flatMap(([name, values]) => {
    const key = name.toLowerCase()
    if (DROPPED.has(key)) return []
    return values.map((value) => [name, redactedValue(key, value)] as const)
  })
}

function redactedValue(key: string, value: string): string {
  if (SECRET_NAME.test(key)) return '(hidden)'
  return URL_VALUED.has(key) ? redactUrl(value) : value
}

function hostnameOf(url: string): string {
  return parseUrl(url)?.hostname ?? ''
}
