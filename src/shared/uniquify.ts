// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
function splitExt(name: string): [string, string] {
  const dot = name.lastIndexOf('.')
  if (dot <= 0) return [name, '']
  return [name.slice(0, dot), name.slice(dot)]
}

export function uniquifyName(name: string, taken: (candidate: string) => boolean): string {
  if (!taken(name)) return name
  const [base, ext] = splitExt(name)
  for (let n = 2; ; n++) {
    const candidate = `${base} (${n})${ext}`
    if (!taken(candidate)) return candidate
  }
}

export function originalName(name: string): string {
  const [base, ext] = splitExt(name)
  return base.replace(/ \(\d+\)$/, '') + ext
}
