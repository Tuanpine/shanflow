// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { useStore } from '../../store'
import { shownStatuses } from '../../store/session-status'
import { taskActiveSessions, withActiveTasks } from '../../store/task-active'
import { relTime } from '../../store/helpers'
import { ladderYield } from '../lib/overlay/useAppPopover'
import { useDismiss } from '../lib/overlay/useDismiss'
import { rosterGlyph, type RosterGlyph } from '../lib/presence'
import { StatusGlyph } from '../lib/StatusGlyph'
import { trace } from '../lib/trace'

const log = trace('app')

interface InboxRow {
  peerId: string
  title: string
  unread: number
  preview: string
  at: number
  glyph: RosterGlyph
}

export function TitlebarMessages(): React.JSX.Element | null {
  const ref = useRef<HTMLDivElement>(null)
  const open = useStore((s) => s.msgList)
  const setMsgList = useStore((s) => s.setMsgList)
  const close = useCallback(() => setMsgList(false), [setMsgList])
  useDismiss(open, ref, close, { yieldWhen: ladderYield })
  const activeId = useStore((s) => s.activeId)
  const conversations = useStore((s) => (activeId ? s.conversations[activeId] : undefined))
  const inboxPeers = useStore((s) => (activeId ? s.inboxPeers[activeId] : undefined))
  const totalUnread = useStore((s) => (activeId ? s.inbox[activeId] : 0)) ?? 0
  const sessions = useStore((s) => s.sessions)
  const statuses = useStore(shownStatuses)
  const active = useStore(taskActiveSessions)
  const unseen = useStore((s) => s.unseen)
  const offline = useStore((s) => s.offline)
  const myTitle = useStore((s) => s.sessions.find((x) => x.id === activeId)?.title)
  const loadConversations = useStore((s) => s.loadConversations)
  const openFocusedConv = useStore((s) => s.openFocusedConv)

  const rows = useMemo<InboxRow[]>(() => {
    const peers = inboxPeers ?? {}
    return [...(conversations ?? [])]
      .map((c) => {
        const peer = sessions.find((x) => x.id === c.peerId)
        const status = withActiveTasks(statuses[c.peerId] ?? 'idle', active[c.peerId])
        const mine = !!myTitle && c.lastFromTitle === myTitle
        return {
          peerId: c.peerId,
          title: peer?.title ?? 'Unknown',
          unread: peers[c.peerId] ?? 0,
          preview: mine ? `You: ${c.lastTitle ?? c.lastText}` : (c.lastTitle ?? c.lastText),
          at: new Date(c.lastAt).getTime(),
          glyph: rosterGlyph(status, unseen[c.peerId] ?? false, offline[c.peerId] ?? false)
        }
      })
      .sort((a, b) => b.at - a.at)
  }, [conversations, inboxPeers, sessions, statuses, active, unseen, offline, myTitle])

  useEffect(() => {
    if (open && activeId) loadConversations(activeId)
  }, [open, activeId, loadConversations])

  if (!activeId) return null

  const openConv = (peerId: string): void => {
    log('titlebar-msg.open', { peerId })
    close()
    openFocusedConv(peerId)
  }

  return (
    <div className="msg-wrap" ref={ref}>
      {open && (
        <div className="msg-pop" role="menu" aria-label="Messages">
          <div className="mbox-head">
            <b>Messages</b>
            {totalUnread > 0 && <span className="sub">{totalUnread} unread</span>}
          </div>
          {rows.length === 0 ? (
            <div className="ov-empty">
              No conversations yet — a leading # in the composer addresses another session.
            </div>
          ) : (
            rows.map((r) => (
              <button
                key={r.peerId}
                className={`mbox-row${r.unread > 0 ? ' unread' : ''}`}
                role="menuitem"
                onClick={() => openConv(r.peerId)}
              >
                <StatusGlyph glyph={r.glyph} />
                <span className="mbox-body">
                  <span className="mbox-l1">
                    <span className="mbox-name">{r.title}</span>
                    {r.unread > 0 ? (
                      <span className="mbox-unread">{r.unread}</span>
                    ) : (
                      <span className="mbox-time">{relTime(r.at)}</span>
                    )}
                  </span>
                  <span className="mbox-prev">{r.preview}</span>
                </span>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}
