// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface PackedUuids {
  packed: string
  other: string[]
}

const CANONICAL = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/
const UUID_BYTES = 16

export function packUuids(uuids: Iterable<string>): PackedUuids {
  const hex: string[] = []
  const other: string[] = []
  for (const u of uuids) {
    if (CANONICAL.test(u)) hex.push(u.replaceAll('-', ''))
    else other.push(u)
  }
  return { packed: Buffer.from(hex.join(''), 'hex').toString('base64'), other }
}

export function unpackUuids({ packed, other }: PackedUuids): string[] {
  const buf = Buffer.from(packed, 'base64')
  const out: string[] = []
  for (let i = 0; i + UUID_BYTES <= buf.length; i += UUID_BYTES) {
    const h = buf.toString('hex', i, i + UUID_BYTES)
    out.push(`${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`)
  }
  return [...out, ...other]
}
