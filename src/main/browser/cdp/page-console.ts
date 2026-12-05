// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { CdpChannel } from '../guest-driver'
import { consoleEntries, type ConsoleEntry, type OwnProperties, type OwnProperty } from './console-format'
import { unlessRefused, type Cdp } from './lease'

export interface ConsoleReplay {
  entries: ConsoleEntry[]
  props: OwnProperties
}

const REPLAYED = new Set(['Runtime.consoleAPICalled', 'Runtime.exceptionThrown', 'Log.entryAdded'])

export async function replayConsole(
  cdp: Cdp,
  channel: CdpChannel,
  pick: (entries: readonly ConsoleEntry[]) => string[]
): Promise<ConsoleReplay> {
  const events: Array<readonly [string, unknown]> = []
  const off = channel.onEvent((method, params) => {
    if (REPLAYED.has(method)) events.push([method, params])
  })
  try {
    await Promise.all([cdp.send('Runtime.enable'), cdp.send('Log.enable')])
    off()
    const entries = consoleEntries(events)
    return { entries, props: await ownProperties(cdp, pick(entries)) }
  } finally {
    off()
    await Promise.allSettled([cdp.send('Runtime.disable'), cdp.send('Log.disable')])
  }
}

async function ownProperties(cdp: Cdp, objectIds: string[]): Promise<OwnProperties> {
  const read = await Promise.all(
    objectIds.map(async (objectId) => {
      const got = await unlessRefused(cdp.send<{ result: OwnProperty[] }>('Runtime.getProperties', { objectId, ownProperties: true }))
      return [objectId, got?.result] as const
    })
  )
  return new Map(read.flatMap(([id, result]) => (result ? [[id, result] as const] : [])))
}
