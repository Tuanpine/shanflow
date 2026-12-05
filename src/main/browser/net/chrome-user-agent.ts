// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function chromeUserAgent(electronUserAgent: string): string {
  const platform = /^Mozilla\/5\.0 \(([^)]*)\)/.exec(electronUserAgent)?.[1]
  const major = /Chrome\/(\d+)/.exec(electronUserAgent)?.[1]
  if (!platform || !major) return electronUserAgent
  return `Mozilla/5.0 (${platform}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${major}.0.0.0 Safari/537.36`
}
