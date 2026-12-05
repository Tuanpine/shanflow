// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ConsoleQuery, RequestQuery } from '../../ports'
import { formatConsole, objectsToRead } from '../cdp/console-format'
import { replayConsole } from '../cdp/page-console'
import { formatRequests } from '../net/network-format'
import type { PageOp } from './page-op'

export async function readConsole(op: PageOp, q: ConsoleQuery): Promise<string> {
  const { entries, props } = await replayConsole(op.cdp, op.handle.cdp, (all) => objectsToRead(all, q.onlyErrors))
  return formatConsole(entries, props, q, op.page)
}

export function readRequests(op: PageOp, q: RequestQuery, usable: (url: string) => boolean): Promise<string> {
  return Promise.resolve(formatRequests(op.handle.traffic(), q, op.page, usable))
}
