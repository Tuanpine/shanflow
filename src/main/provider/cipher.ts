// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { safeStorage } from 'electron'
import type { SecretCipher } from './keys'

export function safeStorageCipher(platform: NodeJS.Platform = process.platform): SecretCipher {
  return {
    available: () => platform !== 'linux' || safeStorage.isEncryptionAvailable(),
    encrypt: (plain) => safeStorage.encryptString(plain).toString('base64'),
    decrypt: (blob) => safeStorage.decryptString(Buffer.from(blob, 'base64'))
  }
}
