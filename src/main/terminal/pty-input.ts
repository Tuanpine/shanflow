// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PtyInput } from '../../shared/protocol'

const MAX_GRID = 1000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null
const gridSide = (v: unknown): number | null =>
  typeof v === 'number' && Number.isInteger(v) && v > 0 ? Math.min(v, MAX_GRID) : null

export function parsePtyInput(msg: unknown): PtyInput | null {
  if (!isRecord(msg) || typeof msg.terminalId !== 'string') return null
  const { terminalId } = msg
  if (msg.kind === 'data') return typeof msg.data === 'string' ? { terminalId, kind: 'data', data: msg.data } : null
  if (msg.kind === 'resize') {
    const cols = gridSide(msg.cols)
    const rows = gridSide(msg.rows)
    return cols && rows ? { terminalId, kind: 'resize', cols, rows } : null
  }
  if (msg.kind === 'ack') {
    const { chars } = msg
    return typeof chars === 'number' && Number.isFinite(chars) && chars >= 0 ? { terminalId, kind: 'ack', chars } : null
  }
  return null
}
