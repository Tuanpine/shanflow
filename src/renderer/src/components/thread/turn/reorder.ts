// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function reorder(ids: readonly string[], id: string, toIndex: number): string[] {
  const rest = ids.filter((x) => x !== id)
  rest.splice(toIndex, 0, id)
  return rest
}
