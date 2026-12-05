// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Pty } from '../ports'

export const nullPty: Pty = {
  available: false,
  spawn() {
    throw new Error('pty adapter not installed — native half is #131 (behind the Electron 41 bump)')
  }
}
