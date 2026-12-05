// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { session, type DownloadItem, type Event, type Session, type WebContents } from 'electron'
import type { NetworkLog } from '../net/network-log'
import { chromeUserAgent } from '../net/chrome-user-agent'

export interface PartitionHooks extends Pick<NetworkLog, 'completed' | 'failed'> {
  download(e: Event, item: DownloadItem, wc: WebContents | undefined): void
}

const hardened = new Set<string>()

export function projectSession(partition: string, hooks: PartitionHooks): Session {
  const s = session.fromPartition(partition)
  if (hardened.has(partition)) return s
  hardened.add(partition)
  s.setUserAgent(chromeUserAgent(s.getUserAgent()))
  s.setPermissionRequestHandler((_wc, _permission, grant) => grant(false))
  s.setPermissionCheckHandler(() => false)
  s.on('will-download', (e, item, wc) => hooks.download(e, item, wc))
  s.webRequest.onCompleted((details) => hooks.completed(details))
  s.webRequest.onErrorOccurred((details) => hooks.failed(details))
  return s
}
