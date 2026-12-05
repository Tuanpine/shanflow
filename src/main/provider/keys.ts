// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { existsSync, readFileSync } from 'fs'
import { atomicWriteSync } from '../platform/atomic-write'
import { logger } from '../platform/logger'

const klog = logger('provider/keys')

export interface SecretCipher {
  available(): boolean
  encrypt(plain: string): string
  decrypt(blob: string): string
}

export class ProviderKeyStore {
  private blobs: Record<string, string> | null = null

  constructor(
    private file: string,
    private cipher: SecretCipher
  ) {}

  available(): boolean {
    return this.cipher.available()
  }

  private load(): Record<string, string> {
    if (this.blobs) return this.blobs
    try {
      this.blobs = existsSync(this.file)
        ? (JSON.parse(readFileSync(this.file, 'utf8')) as Record<string, string>)
        : {}
    } catch (e) {
      klog.warn(`unreadable key file (starting empty): ${e instanceof Error ? e.message : e}`)
      this.blobs = {}
    }
    return this.blobs
  }

  has(provider: string): boolean {
    return Boolean(this.load()[provider])
  }

  get(provider: string): string | undefined {
    const blob = this.load()[provider]
    if (!blob) return undefined
    try {
      return this.cipher.decrypt(blob)
    } catch (e) {
      klog.warn(`key for ${provider} undecryptable (cleared?): ${e instanceof Error ? e.message : e}`)
      return undefined
    }
  }

  set(provider: string, key: string): void {
    const blobs = this.load()
    blobs[provider] = this.cipher.encrypt(key)
    atomicWriteSync(this.file, JSON.stringify(blobs))
    klog.info(`key stored for ${provider}`)
  }

  clear(provider: string): void {
    const blobs = this.load()
    if (!(provider in blobs)) return
    delete blobs[provider]
    atomicWriteSync(this.file, JSON.stringify(blobs))
    klog.info(`key cleared for ${provider}`)
  }

  allSecrets(): string[] {
    return Object.keys(this.load())
      .map((p) => this.get(p))
      .filter((k): k is string => Boolean(k))
  }
}

export function redactSecrets(text: string, secrets: string[]): string {
  let out = text
  for (const s of secrets) {
    if (s.length >= 8) out = out.split(s).join('•••redacted•••')
  }
  return out
}
