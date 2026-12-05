// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function replySuffix(needsResponse: boolean | undefined): string {
  if (needsResponse === undefined) return ''
  return needsResponse ? ' · asks for a reply' : ' · no reply needed'
}
