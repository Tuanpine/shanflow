// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export function collectFiles(dt: DataTransfer): File[] {
  const out: File[] = []
  const seen = new Set<string>()
  const push = (f: File | null): void => {
    if (!f) return
    const key = `${f.name}:${f.size}:${f.type}`
    if (seen.has(key)) return
    seen.add(key)
    out.push(f)
  }
  for (const f of Array.from(dt.files)) push(f)
  for (const it of Array.from(dt.items)) if (it.kind === 'file') push(it.getAsFile())
  return out
}
