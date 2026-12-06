// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { resolveOnPath, type LocateInput } from './locate'
import type { McpServerSpec } from '../step-types'
import type { McpServerWire } from './wire/types'

export interface McpWireResult {
  servers: McpServerWire[]
  skippedHttp: string[]
}

export interface McpWireOptions {
  http: boolean
  where: Omit<LocateInput, 'setting' | 'devOverrides'>
}

const pairs = (record: Record<string, string>): Array<{ name: string; value: string }> =>
  Object.entries(record).map(([name, value]) => ({ name, value }))

export function toAcpMcpServers(specs: readonly McpServerSpec[], opts: McpWireOptions): McpWireResult {
  const servers: McpServerWire[] = []
  const skippedHttp: string[] = []
  for (const spec of specs) {
    if ('url' in spec) {
      if (opts.http) servers.push({ type: 'http', name: spec.name, url: spec.url, headers: pairs(spec.headers) })
      else skippedHttp.push(spec.name)
    } else {
      servers.push({ name: spec.name, command: resolveOnPath(spec.command, opts.where), args: spec.args, env: pairs(spec.env) })
    }
  }
  return { servers, skippedHttp }
}

export const stdioCommands = (servers: readonly McpServerWire[]): string[] =>
  servers.flatMap((s) => ('command' in s ? [s.command] : []))
