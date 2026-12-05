// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { promisify } from 'node:util'

const run = promisify(execFile)
const QUARANTINE = 'com.apple.quarantine'

export async function markDownloaded(path: string, url: string, platform: NodeJS.Platform = process.platform): Promise<void> {
  if (platform === 'darwin') {
    const marked = await run('xattr', ['-p', QUARANTINE, path]).then(
      () => true,
      () => false
    )
    const stamp = Math.floor(Date.now() / 1000).toString(16)
    if (!marked) await run('xattr', ['-w', QUARANTINE, `0081;${stamp};ShanFlow;`, path])
  } else if (platform === 'win32') {
    const zone = `[ZoneTransfer]\r\nZoneId=3\r\nHostUrl=${url}\r\n`
    await writeFile(`${path}:Zone.Identifier`, zone, { flag: 'wx' }).catch(() => undefined)
  }
}
