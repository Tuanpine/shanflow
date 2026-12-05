// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createHash } from 'node:crypto'
import { createWriteStream, existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, rename, rm } from 'node:fs/promises'
import { setTimeout as sleep } from 'node:timers/promises'
import { join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { ReadableStream } from 'node:stream/web'
import { extract } from 'tar'
import { logger } from '../../platform/logger'
import { codexPackageFor, type CodexPackage } from './pin'

export type FetchLike = (url: string, init: { signal: AbortSignal }) => Promise<Response>

export interface DownloadProgress {
  received(bytes: number): void
  installing(): void
}

export type DownloadFailure = 'http' | 'stalled' | 'mismatch' | 'cancelled'

export class CodexDownloadError extends Error {
  public constructor(
    public readonly kind: DownloadFailure,
    message: string
  ) {
    super(message)
    this.name = 'CodexDownloadError'
  }
}

export interface CodexDownloadDeps {
  root: string
  fetch: FetchLike
  platform?: string | undefined
  arch?: string | undefined
  pkg?: CodexPackage | undefined
  stallMs?: number | undefined
}

const log = logger('codex/download')
const STALL_MS = 30_000
const VENDOR = /^package\/vendor\/[^/]+\//
const STAGING = '.staging-'
const RENAME_TRIES = 5
const RENAME_RETRY_MS = 200

export class CodexDownloads {
  public readonly pkg: CodexPackage | undefined
  private running: Promise<void> | undefined
  private cancelled = false
  private abort: AbortController | undefined

  public constructor(private readonly deps: CodexDownloadDeps) {
    this.pkg = deps.pkg ?? codexPackageFor(deps.platform ?? process.platform, deps.arch ?? process.arch)
    void this.prune((name) => name.startsWith('.'))
  }

  public cancel(): void {
    if (!this.running) return
    this.cancelled = true
    this.abort?.abort()
  }

  public busy(): boolean {
    return this.running !== undefined
  }

  public binaries(): string[] {
    const pinned = this.pkg?.name
    return this.folders()
      .sort((a, b) => Number(b === pinned) - Number(a === pinned))
      .map((name) => entrypoint(join(this.deps.root, name), this.deps.platform ?? process.platform))
      .filter((path) => existsSync(path))
  }

  public install(progress: DownloadProgress): Promise<void> {
    if (!this.running) this.cancelled = false
    this.running ??= this.download(progress).finally(() => (this.running = undefined))
    return this.running
  }

  private async download(progress: DownloadProgress): Promise<void> {
    const pkg = this.pkg
    if (!pkg) throw new Error('There’s no Codex download for this computer.')
    const staging = join(this.deps.root, `${STAGING}${pkg.name}`)
    const out = join(staging, 'out')
    const old = join(staging, 'old')
    await rm(staging, { recursive: true, force: true })
    await mkdir(out, { recursive: true })
    try {
      const archive = join(staging, 'codex.tgz')
      await this.fetchVerified(pkg, archive, (bytes) => progress.received(bytes))
      progress.installing()
      await extract({ file: archive, cwd: out, strip: 3, filter: (path) => VENDOR.test(path) })
      const final = join(this.deps.root, pkg.name)
      const replacing = existsSync(final)
      if (replacing) await renameRetrying(final, old)
      await renameRetrying(out, final).catch(async (err: unknown) => {
        if (replacing) await rename(old, final).catch(() => undefined)
        throw err
      })
      log.info(`downloaded Codex ${pkg.name} into ${final}`)
      await this.prune((name) => name !== pkg.name)
    } finally {
      await rm(staging, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  private async fetchVerified(pkg: CodexPackage, archive: string, onProgress: (received: number) => void): Promise<void> {
    const abort = new AbortController()
    this.abort = abort
    const stallMs = this.deps.stallMs ?? STALL_MS
    let stall = setTimeout(() => abort.abort(), stallMs)
    try {
      const res = await this.deps.fetch(pkg.url, { signal: abort.signal })
      if (!res.ok || !res.body) throw new CodexDownloadError('http', `HTTP ${res.status}`)
      const tooBig = new CodexDownloadError('mismatch', `bigger than the pinned ${pkg.bytes} bytes`)
      const hash = createHash('sha512')
      let received = 0
      const meter = new Transform({
        transform: (chunk: Buffer, _encoding, done) => {
          clearTimeout(stall)
          stall = setTimeout(() => abort.abort(), stallMs)
          hash.update(chunk)
          received += chunk.length
          if (received > pkg.bytes) return done(tooBig)
          onProgress(received)
          done(null, chunk)
        }
      })
      await pipeline(Readable.fromWeb(res.body as ReadableStream<Uint8Array>), meter, createWriteStream(archive))
      if (`sha512-${hash.digest('base64')}` !== pkg.integrity) throw new CodexDownloadError('mismatch', 'checksum differs from the pin')
    } catch (err) {
      if (this.cancelled) throw new CodexDownloadError('cancelled', 'stopped by the user')
      throw abort.signal.aborted ? new CodexDownloadError('stalled', `nothing received for ${stallMs} ms`) : err
    } finally {
      clearTimeout(stall)
    }
  }

  private async prune(drop: (name: string) => boolean): Promise<void> {
    for (const name of this.folders(true).filter(drop)) {
      await rm(join(this.deps.root, name), { recursive: true, force: true }).catch(() => undefined)
    }
  }

  private folders(withHidden = false): string[] {
    try {
      return readdirSync(this.deps.root, { withFileTypes: true })
        .filter((d) => d.isDirectory() && (withHidden || !d.name.startsWith('.')))
        .map((d) => d.name)
    } catch {
      return []
    }
  }
}

async function renameRetrying(from: string, to: string): Promise<void> {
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

function entrypoint(folder: string, platform: string): string {
  try {
    const { entrypoint: named } = JSON.parse(readFileSync(join(folder, 'codex-package.json'), 'utf8')) as { entrypoint?: unknown }
    if (typeof named === 'string' && named !== '' && !named.includes('..')) return join(folder, named)
  } catch {
  }
  return join(folder, 'bin', platform === 'win32' ? 'codex.exe' : 'codex')
}
