// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Api } from '@shared/protocol'

declare global {
  interface Window {
    api: Api
  }
}

export {}
