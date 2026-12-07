// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export type WebName = { named: string } | { whole: string }

const bare = (url: string): string => url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/^www\./i, '')

const decode = (s: string): string => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

const KNOWN: [RegExp, (id: string) => string][] = [
  [/^github\.com\/[^/]+\/[^/]+\/pull\/(\d+)(?:[/?#]|$)/, (n) => `PR #${n}`],
  [/^github\.com\/[^/]+\/[^/]+\/issues\/(\d+)(?:[/?#]|$)/, (n) => `Issue #${n}`],
  [/^github\.com\/[^/]+\/[^/]+\/actions\/runs\/(\d+)(?:[/?#]|$)/, (n) => `Actions run ${n}`],
  [/^github\.com\/[^/]+\/[^/]+\/commit\/([0-9a-f]{7,40})(?:[/?#]|$)/i, (sha) => `Commit ${sha.slice(0, 7)}`],
  [/^github\.com\/[^/]+\/[^/]+\/releases\/tag\/([^/?#]+)/, (tag) => `Release ${decode(tag)}`],
  [/^gitlab\.com\/.+?\/-\/merge_requests\/(\d+)(?:[/?#]|$)/, (n) => `MR !${n}`],
  [/^gitlab\.com\/.+?\/-\/issues\/(\d+)(?:[/?#]|$)/, (n) => `Issue #${n}`],
  [/^gitlab\.com\/.+?\/-\/pipelines\/(\d+)(?:[/?#]|$)/, (n) => `Pipeline ${n}`],
  [/^linear\.app\/[^/]+\/issue\/([a-z][a-z0-9]*-\d+)(?:[/?#]|$)/i, (key) => key.toUpperCase()],
  [/^[^/]+\.atlassian\.net\/browse\/([a-z][a-z0-9]*-\d+)(?:[/?#]|$)/i, (key) => key.toUpperCase()]
]

export function webName(url: string): WebName {
  const addr = bare(url)
  for (const [re, name] of KNOWN) {
    const m = re.exec(addr)
    if (m) return { named: name(m[1]!) }
  }
  return { whole: url }
}

export function isBareLink(text: string, url: string): boolean {
  const norm = (s: string): string => bare(s.trim()).replace(/\/$/, '')
  return norm(text) === norm(url)
}
