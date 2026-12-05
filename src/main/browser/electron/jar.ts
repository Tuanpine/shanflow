// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { app, session, type Cookie, type CookiesSetDetails } from 'electron'
import type { BrowserJars } from '../../ports'

export class ElectronBrowserJars implements BrowserJars {
  public async copyCookies(fromPartition: string, toPartition: string): Promise<void> {
    const to = session.fromPartition(toPartition)
    for (const cookie of await to.cookies.get({})) await to.cookies.remove(settable(cookie).url, cookie.name).catch(() => {})
    for (const cookie of await session.fromPartition(fromPartition).cookies.get({})) {
      await to.cookies.set(settable(cookie)).catch(() => {})
    }
    await to.cookies.flushStore()
  }

  public clear(partition: string): Promise<void> {
    return session.fromPartition(partition).clearData()
  }

  public exists(partition: string): boolean {
    return existsSync(join(app.getPath('sessionData'), 'Partitions', partition.replace(/^persist:/, '')))
  }
}

function settable(cookie: Cookie): CookiesSetDetails {
  const { domain = '', hostOnly, session: _session, ...rest } = cookie
  const url = `${cookie.secure ? 'https' : 'http'}://${domain.replace(/^\./, '')}${cookie.path ?? '/'}`
  return { ...rest, url, ...(hostOnly ? {} : { domain }) }
}
