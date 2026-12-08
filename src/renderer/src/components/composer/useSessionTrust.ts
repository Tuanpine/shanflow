// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import { messagingProjectScope } from '@shared/protocol'
import { familyRelation } from '@shared/nesting'
import { useStore } from '../../store'
import { usage } from '../../usage'

const NO_TRUST = { all: false, targets: [] as string[] }

export type TrustPeer = { id: string; title: string; project?: string | undefined }

export function useSessionTrust(): {
  activeId: string | null
  peers: TrustPeer[]
  isTrusted(p: TrustPeer): boolean
  trustCount: number
  togglePeer(peerId: string): void
  setMany(ids: string[], on: boolean): void
} {
  const activeId = useStore((s) => s.activeId)
  const sessions = useStore((s) => s.sessions)
  const projects = useStore((s) => s.projects)
  const projectLinks = useStore((s) => s.projectLinks)
  const trust = useStore((s) => (activeId ? s.sendTrust[activeId] : undefined)) ?? NO_TRUST
  const setSendTrust = useStore((s) => s.setSendTrust)

  const peers = useMemo(() => {
    const active = sessions.find((x) => x.id === activeId)
    if (!active) return []
    const scope = messagingProjectScope(projectLinks, active.projectId)
    return sessions
      .filter((x) => scope.has(x.projectId) && x.id !== active.id && !x.archived && !familyRelation(active, x))
      .map((x) => ({
        id: x.id,
        title: x.title,
        project:
          x.projectId === active.projectId
            ? undefined
            : projects.find((p) => p.id === x.projectId)?.name
      }))
  }, [sessions, activeId, projectLinks, projects])

  const isTrusted = (p: TrustPeer): boolean => (trust.all && !p.project) || trust.targets.includes(p.id)
  const trustCount = trust.all ? peers.filter((p) => !p.project).length : trust.targets.length

  const trusted = (): Set<string> =>
    new Set([...trust.targets, ...(trust.all ? peers.filter((p) => !p.project).map((p) => p.id) : [])])

  const togglePeer = (peerId: string): void => {
    if (!activeId) return
    const next = trusted()
    if (!next.delete(peerId)) {
      next.add(peerId)
      usage.count('trust.enabled')
    }
    setSendTrust(activeId, false, [...next])
  }

  const setMany = (ids: string[], on: boolean): void => {
    if (!activeId) return
    if (on) usage.count('trust.enabled')
    if (ids.length === peers.length) return setSendTrust(activeId, on, [])
    const next = trusted()
    for (const id of ids) {
      if (on) next.add(id)
      else next.delete(id)
    }
    setSendTrust(activeId, false, [...next])
  }

  return { activeId, peers, isTrusted, trustCount, togglePeer, setMany }
}
