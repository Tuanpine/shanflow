// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { parentPort } from 'node:worker_threads'
import { loadFileFacts } from './facts-cache'
import type { ScanRequest, ScanResponse } from './facts-scan-protocol'

const port = parentPort!

port.on('message', ({ id, file, cacheDir }: ScanRequest) => {
  void loadFileFacts(file, cacheDir).then(
    (facts) => port.postMessage({ id, facts } satisfies ScanResponse),
    (err: unknown) => port.postMessage({ id, error: String(err) } satisfies ScanResponse)
  )
})

port.postMessage({ ready: true } satisfies ScanResponse)
