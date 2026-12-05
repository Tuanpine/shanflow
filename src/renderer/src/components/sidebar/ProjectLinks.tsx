// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { linkedProjectIds, type Project, type ProjectId } from '@shared/protocol'
import { useStore } from '../../store'
import { docZoom } from '../../fontScale'
import { useDismiss } from '../lib/overlay/useDismiss'
import { onEscape } from '../lib/overlay/escape'
import { keyText } from '../lib/chords'
import { Folder } from '../icons'
import { trace } from '../lib/trace'

const log = trace('sidebar')

export const ChainIcon = (): React.JSX.Element => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
    <path d="M6.6 9.4a2.6 2.6 0 0 0 3.7 0l2.1-2.1a2.6 2.6 0 0 0-3.7-3.7l-.9.9" />
    <path d="M9.4 6.6a2.6 2.6 0 0 0-3.7 0L3.6 8.7a2.6 2.6 0 0 0 3.7 3.7l.9-.9" />
  </svg>
)

export function ProjectLinkChain({
  project,
  onManage
}: {
  project: Project
  onManage: () => void
}) {
  const links = useStore((s) => s.projectLinks)
  const projects = useStore((s) => s.projects)
  const selectProject = useStore((s) => s.selectProject)
  const toggleProject = useStore((s) => s.toggleProject)
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null)
  const popRef = useRef<HTMLDivElement>(null)

  const [style, setStyle] = useState<{ top: number; left: number }>({ top: 0, left: 0 })
  useLayoutEffect(() => {
    const el = popRef.current
    if (!el || !anchor) return
    const z = docZoom()
    setStyle({
      top: Math.min(anchor.top, window.innerHeight - el.offsetHeight * z - 8) / z,
      left: Math.min(anchor.left, window.innerWidth - el.offsetWidth * z - 8) / z
    })
  }, [anchor])

  useDismiss(!!anchor, popRef, () => setAnchor(null))

  const partnerIds = linkedProjectIds(links, project.id)
  if (partnerIds.length === 0) return null
  const partners = projects.filter((p) => partnerIds.includes(p.id))
  const names = partners.map((p) => p.name).join(', ')

  const jump = (id: ProjectId): void => {
    setAnchor(null)
    log('link-jump', { from: project.id, to: id })
    selectProject(id)
    if (!useStore.getState().expanded[id]) toggleProject(id)
    document.querySelector(`[data-proj="${id}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <>
      <button
        className="proj-action-btn proj-link"
        tabIndex={-1}
        data-tip={`Linked with ${names}`}
        aria-label="Linked projects"
        aria-haspopup="menu"
        aria-expanded={!!anchor}
        onClick={(e) => {
          e.stopPropagation()
          if (anchor) {
            setAnchor(null)
            return
          }
          const r = e.currentTarget.getBoundingClientRect()
          setAnchor({ top: r.bottom + 4, left: r.left })
        }}
      >
        <ChainIcon />
      </button>
      {anchor &&
        createPortal(
          <div
            className="lk-pop"
            ref={popRef}
            style={style}
            role="menu"
            aria-label="Linked with"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lk-cap">Linked with</div>
            {partners.map((p) => (
              <button key={p.id} className="lk-item" role="menuitem" onClick={() => jump(p.id)}>
                <Folder />
                <span className="nm">{p.name}</span>
              </button>
            ))}
            <button
              className="lk-item lk-manage"
              role="menuitem"
              onClick={() => {
                setAnchor(null)
                onManage()
              }}
            >
              <ChainIcon />
              <span className="nm">Manage links…</span>
            </button>
          </div>,
          document.body
        )}
    </>
  )
}

export function LinkProjectsSheet({ project, onClose }: { project: Project; onClose: () => void }) {
  const projects = useStore((s) => s.projects)
  const links = useStore((s) => s.projectLinks)
  const setProjectLinks = useStore((s) => s.setProjectLinks)
  const [picked, setPicked] = useState<Set<ProjectId>>(
    () => new Set(linkedProjectIds(links, project.id))
  )

  const candidates = projects
    .filter((p) => p.id !== project.id && p.workspaceId === project.workspaceId)
    .sort((a, b) => a.name.localeCompare(b.name))

  const toggle = (id: ProjectId): void =>
    setPicked((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  const done = (): void => {
    log('link-set', { projectId: project.id, partners: picked.size })
    void setProjectLinks(project.id, [...picked])
    onClose()
  }

  return (
    <div className="exit-scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        className="sheet lk-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Link projects"
        tabIndex={-1}
        onKeyDown={onEscape(onClose)}
      >
        <div className="sheet-head">
          <b>
            Link projects with <span className="lk-host">{project.name}</span>
          </b>
        </div>
        <div className="sheet-body lk-why">
          Sessions in {project.name} and a linked project can message each other —{' '}
          <b>every send is still confirmed</b>.
        </div>
        <div className="lk-list">
          {candidates.length === 0 && (
            <div className="lk-empty">No other project in this workspace to link.</div>
          )}
          {candidates.map((p, i) => {
            const on = picked.has(p.id)
            return (
              <button
                key={p.id}
                autoFocus={i === 0}
                className={`lk-check${on ? ' on' : ''}`}
                role="checkbox"
                aria-checked={on}
                onClick={() => toggle(p.id)}
              >
                <span className="lk-box">
                  <svg viewBox="0 0 12 12" fill="none" strokeWidth={2}>
                    <path d="M2 6.2L4.8 9 10 3.4" />
                  </svg>
                </span>
                <Folder />
                <span className="nm">{p.name}</span>
              </button>
            )
          })}
        </div>
        <div className="sheet-actions lk-foot">
          <button type="button" className="btn" autoFocus={candidates.length === 0} onClick={onClose}>
            Cancel <span className="key">{keyText({ key: 'Escape' })}</span>
          </button>
          <button type="button" className="btn primary" onClick={done} disabled={candidates.length === 0}>
            Done
          </button>
        </div>
      </div>
    </div>
  )
}
