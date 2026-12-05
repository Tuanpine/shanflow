// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { shell } from 'electron'
import type { ExternalUrlOpener } from '../ports'
import { isAllowedExternalUrl } from '../windows/web-containment'

const WEB = new Set(['http:', 'https:'])

export const electronUrlOpener: ExternalUrlOpener = {
  open: async (url) => {
    if (!isAllowedExternalUrl(url) || !WEB.has(new URL(url).protocol)) throw new Error('Refused to open a non-web link')
    await shell.openExternal(url)
  }
}
