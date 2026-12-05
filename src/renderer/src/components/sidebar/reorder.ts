// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ProjectId, Session, SessionId } from '@shared/protocol'

export const SESSION_MIME = 'application/x-ccc-session'
export const GROUP_MIME = 'application/x-ccc-group'

let dragFrom: ProjectId | null = null

export const MAIN_CHECKOUT = ''
let dragPlace: string | null = null

export function startSessionDrag(e: React.DragEvent, session: Session, place: string): void {
  e.dataTransfer.setData(SESSION_MIME, JSON.stringify({ id: session.id, from: session.projectId }))
  e.dataTransfer.effectAllowed = 'move'
  dragFrom = session.projectId
  dragPlace = place
}

export function endSessionDrag(): void {
  dragFrom = null
  dragPlace = null
}

export const ownSessionDrag = (e: React.DragEvent, projectId: ProjectId, place = MAIN_CHECKOUT): boolean =>
  e.dataTransfer.types.includes(SESSION_MIME) && dragFrom === projectId && dragPlace === place

export function dropOrder(
  projSessions: Session[],
  dragId: SessionId,
  overId: SessionId,
  after: boolean
): SessionId[] {
  const ids = projSessions.map((s) => s.id).filter((id) => id !== dragId)
  const at = ids.indexOf(overId)
  ids.splice(after ? at + 1 : at, 0, dragId)
  return ids
}

export function dropGroupOrder(groupIds: string[], dragId: string, overId: string, after: boolean): string[] {
  const ids = groupIds.filter((id) => id !== dragId)
  const at = ids.indexOf(overId)
  ids.splice(after ? at + 1 : at, 0, dragId)
  return ids
}

export function payloadFor(e: React.DragEvent): { id: SessionId; from: ProjectId } | null {
  try {
    return JSON.parse(e.dataTransfer.getData(SESSION_MIME))
  } catch {
    return null
  }
}

export function groupPayloadFor(e: React.DragEvent): { id: string; from: ProjectId } | null {
  try {
    return JSON.parse(e.dataTransfer.getData(GROUP_MIME))
  } catch {
    return null
  }
}
