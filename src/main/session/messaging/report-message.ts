// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { randomUUID } from 'crypto'
import type { ChildReportRow } from '@shared/protocol'
import { reportDisplay } from '../../transcript'
import type { QueuedMessage } from './queue-view'

type ReportFields = Pick<QueuedMessage, 'from' | 'fromId' | 'text'> & { report: ChildReportRow[] }

export function reportFields(rows: ChildReportRow[]): ReportFields {
  return { ...reportDisplay(rows), fromId: rows[0]?.childId ?? '', report: rows }
}

export function reportMessage(rows: ChildReportRow[], hops: number): Omit<QueuedMessage, 'seq'> {
  return { ...reportFields(rows), sendId: randomUUID(), hopsSinceUser: hops }
}

export function withRow(rows: readonly ChildReportRow[], row: ChildReportRow): ChildReportRow[] {
  const at = rows.findIndex((r) => r.childId === row.childId)
  return at < 0 ? [...rows, row] : rows.map((r, i) => (i === at ? row : r))
}
