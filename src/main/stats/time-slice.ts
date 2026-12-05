// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { yieldToEventLoop } from '../transcript/stream'

const SLICE_MS = 10

export function timeSlicer(sliceMs = SLICE_MS): () => Promise<void> {
  let start = performance.now()
  return async () => {
    if (performance.now() - start < sliceMs) return
    await yieldToEventLoop()
    start = performance.now()
  }
}
