// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function inheritLabel(inherit: Set<string>, total: number): string {
  return `Inherit (${inherit.size === total ? 'all' : inherit.size})`
}
