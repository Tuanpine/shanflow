// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { asGroupId, type ProjectId, type Session, type SessionId } from '@shared/protocol'
import { useStore } from '../../store'
import type { Reorder, RowDnd } from './SessionRow'
import {
  SESSION_MIME,
  GROUP_MIME,
  dropOrder,
  dropGroupOrder,
  payloadFor,
  groupPayloadFor,
  ownSessionDrag,
  endSessionDrag,
  MAIN_CHECKOUT
} from './reorder'
import { trace } from '../lib/trace'

const log = trace('sidebar')

type HeaderDnd = {
  onDragOver: (e: React.DragEvent) => void
  onDragLeave: (e: React.DragEvent) => void
  onDrop: (e: React.DragEvent) => void
}

type Line = '' | ' drop-before' | ' drop-after'

export type GroupDnd = HeaderDnd & {
  assignOver: boolean
  reorderClass: '' | ' dragging'
  bandClass: Line
  onDragStart: (e: React.DragEvent) => void
  onDragEnd: () => void
  onBandDragOver: (e: React.DragEvent) => void
  onBandDrop: (e: React.DragEvent) => void
}

type Over = { id: string; overId: string | null; after: boolean }

const lowerHalf = (e: React.DragEvent): boolean => {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  return e.clientY - rect.top > rect.height / 2
}

const headerTop = (e: React.DragEvent): boolean => {
  const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
  return e.clientY - rect.top < rect.height * 0.3
}

export function useSessionDnD({
  projectId,
  manual,
  projSessions,
  topIds,
  placeOf
}: {
  projectId: ProjectId
  manual: boolean
  projSessions: Session[]
  topIds: string[]
  placeOf: (s: Session) => string
}): {
  groupOver: string | null
  ungroupOver: boolean
  rowDnd: RowDnd
  dropClassOf: (id: SessionId) => Reorder['dropClass']
  ungroupZoneDnd: HeaderDnd
  groupDndFor: (id: string, takesSessions?: boolean) => GroupDnd
} {
  const sessions = useStore((s) => s.sessions)
  const reorderSessions = useStore((s) => s.reorderSessions)
  const arrangeTop = useStore((s) => s.arrangeTop)
  const assignSessionToGroup = useStore((s) => s.assignSessionToGroup)

  const [groupOver, setGroupOver] = useState<string | null>(null)
  const [ungroupOver, setUngroupOver] = useState(false)
  const [drag, setDrag] = useState<Over | null>(null)
  const [gdrag, setGdrag] = useState<Over | null>(null)
  const endDrags = (): void => {
    setDrag(null)
    setGdrag(null)
  }
  const aim = (lead: Over, isBand: boolean, overId: string, after: boolean): void => {
    if (lead.overId !== overId || lead.after !== after) (isBand ? setGdrag : setDrag)({ ...lead, overId, after })
  }

  useEffect(() => {
    const clear = (): void => {
      setGroupOver(null)
      setUngroupOver(false)
      endSessionDrag()
    }
    const end = (): void => {
      clear()
      endDrags()
    }
    window.addEventListener('drop', clear, true)
    window.addEventListener('dragend', end, true)
    return () => {
      window.removeEventListener('drop', clear, true)
      window.removeEventListener('dragend', end, true)
    }
  }, [])

  const live = useRef({ drag, gdrag, sessions, projSessions, placeOf, topIds })
  useLayoutEffect(() => {
    live.current = { drag, gdrag, sessions, projSessions, placeOf, topIds }
  })
  const draggedOf = (id: string): Session | undefined => live.current.sessions.find((x) => x.id === id)
  const samePlace = (dragId: string, s: Session): boolean => {
    const dragged = draggedOf(dragId)
    return !!dragged && live.current.placeOf(dragged) === live.current.placeOf(s)
  }
  const placeTop = (id: string, overId: string, after: boolean): void => {
    const dragged = draggedOf(id)
    if (dragged?.groupId) assignSessionToGroup(dragged.id, null)
    const order = dropGroupOrder(live.current.topIds, id, overId, after)
    log('dnd-drop', { kind: 'top', projectId, ids: order })
    arrangeTop(projectId, order)
  }
  const isTop = (s: Session): boolean => manual && live.current.topIds.includes(s.id)

  const rowDnd = useMemo(
    (): RowDnd => ({
      manual,
      start: (s) => {
        if (!manual) return
        log('dnd-start', { kind: 'session', id: s.id })
        setDrag({ id: s.id, overId: null, after: false })
      },
      over: (e, s) => {
        const { drag, gdrag } = live.current
        const lead = gdrag ?? drag
        if (!lead || !(gdrag ? isTop(s) : samePlace(lead.id, s))) return
        e.stopPropagation()
        if (lead.id === s.id) return
        e.preventDefault()
        aim(lead, !!gdrag, s.id, lowerHalf(e))
      },
      drop: (e, s) => {
        const { drag, gdrag, projSessions } = live.current
        const lead = gdrag ?? drag
        if (!lead || lead.id === s.id || !(gdrag ? isTop(s) : samePlace(lead.id, s))) return
        e.preventDefault()
        e.stopPropagation()
        if (gdrag || isTop(s)) placeTop(lead.id, s.id, lead.after)
        else {
          const dragged = draggedOf(lead.id)
          const targetGroup = s.groupId ?? null
          if (dragged && live.current.placeOf(dragged) === MAIN_CHECKOUT && (dragged.groupId ?? null) !== targetGroup) {
            log('dnd-assign', { sessionId: lead.id, groupId: targetGroup })
            assignSessionToGroup(dragged.id, targetGroup)
          }
          const order = dropOrder(projSessions, lead.id as SessionId, s.id, lead.after)
          log('dnd-drop', { kind: 'session', projectId, ids: order })
          reorderSessions(projectId, order)
        }
        endDrags()
      },
      end: () => setDrag(null)
    }),
    [manual, projectId, assignSessionToGroup, reorderSessions, arrangeTop]
  )

  const lineOf = (o: Over | null, id: string): Line => (o?.overId === id ? (o.after ? ' drop-after' : ' drop-before') : '')
  const dropClassOf = (id: SessionId): Reorder['dropClass'] => (drag?.id === id ? ' dragging' : lineOf(drag, id) || lineOf(gdrag, id))

  const ungroupZoneDnd: HeaderDnd = {
    onDragOver: (e) => {
      if (!ownSessionDrag(e, projectId)) return
      e.preventDefault()
      if (!ungroupOver) setUngroupOver(true)
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setUngroupOver(false)
    },
    onDrop: (e) => {
      if (!e.dataTransfer.types.includes(SESSION_MIME)) return
      setUngroupOver(false)
      setDrag(null)
      const payload = payloadFor(e)
      if (!payload || payload.from !== projectId) return
      const cur = sessions.find((s) => s.id === payload.id)
      if (cur?.groupId && placeOf(cur) === MAIN_CHECKOUT) {
        log('dnd-drop', { kind: 'ungroup', sessionId: payload.id })
        assignSessionToGroup(payload.id, null)
      }
    }
  }

  const topSessionDrag = (e: React.DragEvent): boolean => manual && !!drag && ownSessionDrag(e, projectId)

  const groupDndFor = (groupId: string, takesSessions = true): GroupDnd => ({
    assignOver: groupOver === groupId,
    reorderClass: gdrag?.id === groupId ? ' dragging' : '',
    bandClass: lineOf(gdrag, groupId) || lineOf(drag, groupId),
    onDragStart: (e) => {
      e.dataTransfer.setData(GROUP_MIME, JSON.stringify({ id: groupId, from: projectId }))
      e.dataTransfer.effectAllowed = 'move'
      log('dnd-start', { kind: 'group', id: groupId })
      setGdrag({ id: groupId, overId: null, after: false })
    },
    onDragEnd: () => setGdrag(null),
    onDragOver: (e) => {
      if (e.dataTransfer.types.includes(GROUP_MIME)) return
      if (!takesSessions || (topSessionDrag(e) && headerTop(e))) {
        if (!manual) e.stopPropagation()
        if (groupOver === groupId) setGroupOver(null)
        return
      }
      if (!ownSessionDrag(e, projectId)) return
      e.preventDefault()
      e.stopPropagation()
      if (groupOver !== groupId) setGroupOver(groupId)
      if (drag?.overId) setDrag({ ...drag, overId: null })
    },
    onDragLeave: (e) => {
      if (!e.currentTarget.contains(e.relatedTarget as Node)) setGroupOver(null)
    },
    onDrop: (e) => {
      if (!e.dataTransfer.types.includes(SESSION_MIME) || !takesSessions || (manual && drag && headerTop(e))) return
      e.preventDefault()
      e.stopPropagation()
      setGroupOver(null)
      const payload = payloadFor(e)
      const cur = payload && sessions.find((s) => s.id === payload.id)
      if (payload && payload.from === projectId && cur && placeOf(cur) === MAIN_CHECKOUT) {
        log('dnd-drop', { kind: 'assignToGroup', sessionId: payload.id, groupId })
        assignSessionToGroup(payload.id, asGroupId(groupId))
      }
      setDrag(null)
    },
    onBandDragOver: (e) => {
      const isBand = e.dataTransfer.types.includes(GROUP_MIME)
      const lead = isBand ? gdrag : topSessionDrag(e) ? drag : null
      if (!lead || lead.id === groupId) return
      e.preventDefault()
      e.stopPropagation()
      aim(lead, isBand, groupId, lowerHalf(e))
    },
    onBandDrop: (e) => {
      const isBand = e.dataTransfer.types.includes(GROUP_MIME)
      const lead = isBand ? gdrag : manual && e.dataTransfer.types.includes(SESSION_MIME) ? drag : null
      if (!lead || lead.overId !== groupId) return
      e.preventDefault()
      e.stopPropagation()
      const payload = isBand ? groupPayloadFor(e) : payloadFor(e)
      const dragged = !isBand && draggedOf(lead.id)
      const fits = isBand || (dragged && placeOf(dragged) === MAIN_CHECKOUT)
      if (payload && payload.from === projectId && payload.id !== groupId && fits) placeTop(lead.id, groupId, lead.after)
      endDrags()
    }
  })

  return { groupOver, ungroupOver, rowDnd, dropClassOf, ungroupZoneDnd, groupDndFor }
}
