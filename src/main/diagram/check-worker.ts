// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { parentPort } from 'node:worker_threads'
import { checkMermaid } from './mermaid-check'
import type { CheckRequest, CheckResponse } from './check-protocol'

const port = parentPort!

port.on('message', ({ id, code }: CheckRequest) => {
  void checkMermaid(code).then((result) => port.postMessage({ id, result } satisfies CheckResponse))
})
