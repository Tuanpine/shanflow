// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { trace } from '../components/lib/trace'

const log = trace('store')

export function bestEffort(promise: Promise<unknown>, tag: string): void {
  promise.catch((err) => log.warn('best-effort-failed', { tag, err: String(err) }))
}
