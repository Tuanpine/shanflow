// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createHash } from 'node:crypto'
import { createWriteStream } from 'node:fs'
import { rename } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'

export type FetchLike = (url: string, init: { signal: AbortSignal }) => Promise<Response>

export interface PinnedFile {
  url: string
  bytes: number
  digest: { algo: 'sha256' | 'sha512'; encoding: 'hex' | 'base64'; value: string }
}

export type DownloadFailure = 'http' | 'stalled' | 'mismatch' | 'cancelled'

export class DownloadError extends Error {
  public constructor(
    public readonly kind: DownloadFailure,
    message: string
  ) {
    super(message)
    this.name = 'DownloadError'
  }
}

export interface FetchVerifiedOptions {
  fetch: FetchLike
  signal: AbortSignal
  stallMs: number
  onBytes(received: number): void
}

export async function fetchVerified(file: PinnedFile, to: string, opts: FetchVerifiedOptions): Promise<void> {
  const abort = new AbortController()
  const cancel = (): void => abort.abort()
  opts.signal.addEventListener('abort', cancel)
  let stall = setTimeout(() => abort.abort(), opts.stallMs)
  try {
    const res = await opts.fetch(file.url, { signal: abort.signal })
    if (!res.ok || !res.body) throw new DownloadError('http', `HTTP ${res.status}`)
    const tooBig = new DownloadError('mismatch', `bigger than the pinned ${file.bytes} bytes`)
    const hash = createHash(file.digest.algo)
    let received = 0
    const meter = new Transform({
      transform: (chunk: Buffer, _encoding, done) => {
        clearTimeout(stall)
        stall = setTimeout(() => abort.abort(), opts.stallMs)
        hash.update(chunk)
        received += chunk.length
        if (received > file.bytes) return done(tooBig)
        opts.onBytes(received)
        done(null, chunk)
      }
    })
    await pipeline(Readable.fromWeb(res.body as ReadableStream<Uint8Array>), meter, createWriteStream(to))
    if (hash.digest(file.digest.encoding) !== file.digest.value) throw new DownloadError('mismatch', 'checksum differs from the pin')
  } catch (err) {
    if (opts.signal.aborted) throw new DownloadError('cancelled', 'stopped by the user')
    throw abort.signal.aborted ? new DownloadError('stalled', `nothing received for ${opts.stallMs} ms`) : err
  } finally {
    clearTimeout(stall)
    opts.signal.removeEventListener('abort', cancel)
  }
}

const RENAME_TRIES = 5
const RENAME_RETRY_MS = 200

export async function renameRetrying(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await rename(from, to)
    } catch (err) {
      const code = (err as NodeJS.ErrnoException).code
      if (attempt >= RENAME_TRIES || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) throw err
      await sleep(RENAME_RETRY_MS)
    }
  }
}
