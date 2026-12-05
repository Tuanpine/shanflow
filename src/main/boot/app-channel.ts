// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app } from 'electron'
import type { ReleaseChannel } from '@shared/protocol'
import { resolveReleaseChannel } from '../platform/release-channel'

export function appChannel(): ReleaseChannel {
  return resolveReleaseChannel({
    baked: __RELEASE_CHANNEL__,
    packaged: app.isPackaged,
    flavor: __APP_FLAVOR__,
    forced: process.env['SHANFLOW_CHANNEL'] === '1'
  })
}
