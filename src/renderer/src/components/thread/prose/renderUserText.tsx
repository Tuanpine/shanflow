// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { messagingProjectScope, sessionRoot, type TerminalOutputPart } from '@shared/protocol'
import { useStore } from '../../../store'
import { activateProps } from '../../lib/activate'
import { FileLink, fullWindowTip } from '../actions/FileLink'
import { PathRef } from './FileRef'
import { SentTermRef } from './SentTermRef'
import { ThreadLink } from './ThreadLink'
import { detectPaths, scanUserText, type Mark } from './userText'
import { useThreadSession } from '../thread-engine'

const api = window.api

export function SessionMention({ id, name, className }: { id: string; name: string; className: string }) {
  return (
    <span
      className={className}
      {...activateProps(() => void useStore.getState().openSession(id))}
      data-tip={`Open ${name}`}
    >
      #{name}
    </span>
  )
}

function markNode(mk: Mark, text: string, resolved: Record<string, string>): ReactNode {
  switch (mk.kind) {
    case 'term':
      return <SentTermRef key={mk.start} part={mk.part} />
    case 'file':
      return (
        <FileLink
          key={mk.start}
          path={mk.path}
          text={`@${mk.path}`}
          title={fullWindowTip(mk.path)}
          className="ut-file"
        />
      )
    case 'session':
      return <SessionMention key={mk.start} id={mk.id} name={mk.name} className="ut-hash" />
    case 'agent':
      return (
        <span key={mk.start} className="men agent" data-tip={text.slice(mk.start, mk.end)}>
          /{mk.name}
        </span>
      )
    case 'path':
      return <PathRef key={mk.start} raw={mk.raw} resolved={resolved} />
    case 'url':
      return (
        <ThreadLink key={mk.start} href={mk.href}>
          {mk.href}
        </ThreadLink>
      )
  }
}

export function renderUserText(
  text: string,
  resolved: Record<string, string>,
  peers: Map<string, string>,
  terminals: TerminalOutputPart[] = []
): ReactNode {
  const marks = scanUserText(text, peers, terminals)
  if (marks.length === 0) return text
  const out: ReactNode[] = []
  let last = 0
  for (const mk of marks) {
    if (mk.start > last) out.push(text.slice(last, mk.start))
    out.push(markNode(mk, text, resolved))
    last = mk.end
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function useMentionPeers(): Map<string, string> {
  const sid = useThreadSession()
  const sessions = useStore((s) => s.sessions)
  const links = useStore((s) => s.projectLinks)
  return useMemo(() => {
    const peers = new Map<string, string>()
    const me = sessions.find((s) => s.id === sid)
    if (!me) return peers
    const scope = messagingProjectScope(links, me.projectId)
    const seen = new Set<string>()
    for (const s of sessions) {
      if (s.id === me.id || s.archived || !scope.has(s.projectId)) continue
      const key = s.title.toLowerCase()
      if (seen.has(key)) peers.delete(key)
      else peers.set(key, s.id)
      seen.add(key)
    }
    return peers
  }, [sid, sessions, links])
}

export function useResolvedPaths(text: string, extra: readonly string[] = []): Record<string, string> {
  const sid = useThreadSession()
  const root = useStore((s) => {
    const own = s.sessions.find((x) => x.id === sid)
    return own && sessionRoot(own)
  })
  const [resolved, setResolved] = useState<Record<string, string>>({})
  const extraKey = extra.join('\n')
  useEffect(() => {
    const picked = extraKey ? extraKey.split('\n') : []
    const tokens = [...new Set([...detectPaths(text).map((t) => t.raw), ...picked])]
    if (!root || tokens.length === 0) {
      setResolved({})
      return
    }
    let live = true
    void api.resolveRootPaths(root, tokens).then((r) => live && setResolved(r))
    return () => {
      live = false
    }
  }, [text, extraKey, root])
  return resolved
}
