// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function assertNever(value: never): never {
  throw new Error(`Unhandled variant: ${String(value)}`)
}
