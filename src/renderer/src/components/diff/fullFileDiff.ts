// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiffLine } from '@shared/protocol'

export function bodyLines(body: string): string[] {
  const parts = body.split('\n')
  if (parts.length > 1 && parts[parts.length - 1] === '') parts.pop()
  return parts
}

export function fullFileDiff(body: string, hunks: DiffLine[]): DiffLine[] {
  const lines = bodyLines(body)
  const addNewNos = new Set<number>()
  const delsAfter = new Map<number, DiffLine[]>()
  let cursor = 0
  for (const h of hunks) {
    if (h.type === 'add') {
      if (h.newNo) addNewNos.add(h.newNo)
      cursor = h.newNo ?? cursor
    } else if (h.type === 'ctx') {
      cursor = h.newNo ?? cursor
    } else if (h.type === 'del') {
      const arr = delsAfter.get(cursor) ?? []
      arr.push(h)
      delsAfter.set(cursor, arr)
    }
  }

  const out: DiffLine[] = []
  let oldNo = 1
  const flushDels = (anchor: number): void => {
    const arr = delsAfter.get(anchor)
    if (!arr) return
    for (const d of arr) out.push({ type: 'del', oldNo: oldNo++, text: d.text })
  }

  flushDels(0)
  for (let i = 0; i < lines.length; i++) {
    const newNo = i + 1
    const line = lines[i]!
    if (addNewNos.has(newNo)) {
      out.push({ type: 'add', newNo, text: line })
    } else {
      out.push({ type: 'ctx', oldNo, newNo, text: line })
      oldNo++
    }
    flushDels(newNo)
  }
  return out
}
