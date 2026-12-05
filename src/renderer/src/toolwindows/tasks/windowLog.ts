// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { trace } from '../../components/lib/trace'

export const log = trace('tasks')

export const logFailedCall =
  (call: string) =>
  (err: unknown): undefined => {
    log.warn(`window.${call} failed`, { err: String(err) })
    return undefined
  }
