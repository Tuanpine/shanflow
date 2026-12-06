// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { sessionEngine } from '@shared/engines'
import { useStore } from '../../store'
import { pluginsOn, rosterOf, type PluginsTarget } from '../../store/slices/plugins'
import { usePluginRead } from '../plugins/usePluginRoster'

const Puzzle = ({ className }: { className: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden="true">
    <path d="M19.44 7.85c-.05.32.06.65.29.88l1.57 1.57a2.41 2.41 0 010 3.41l-1.61 1.61a.98.98 0 01-.84.28c-.47-.07-.8-.48-.97-.93a2.5 2.5 0 10-3.21 3.21c.45.17.86.5.93.97a.98.98 0 01-.28.84l-1.61 1.61a2.41 2.41 0 01-3.41 0l-1.57-1.57a1.03 1.03 0 00-.88-.29c-.49.07-.84.5-1.02.97a2.5 2.5 0 11-3.24-3.24c.46-.18.89-.53.97-1.02a1.03 1.03 0 00-.29-.88l-1.57-1.57a2.41 2.41 0 010-3.41L4.23 8.77c.24-.24.58-.35.92-.3.52.08.88.53 1.07 1.01a2.5 2.5 0 103.26-3.26c-.48-.2-.93-.56-1.01-1.07-.05-.34.06-.68.3-.92l1.53-1.53a2.41 2.41 0 013.41 0l1.57 1.57c.23.23.56.34.88.29.49-.07.84-.5 1.02-.97a2.5 2.5 0 113.24 3.24c-.46.18-.89.53-.97 1.02z" />
  </svg>
)

export function PluginsLauncher({ open, onOpen }: { open: boolean; onOpen(target: PluginsTarget): void }) {
  const session = useStore((s) => s.sessions.find((x) => x.id === s.activeId))
  const newEngine = useStore((s) => s.newSessionEngine)
  const projectId = useStore((s) => session?.projectId ?? s.selectedProjectId ?? undefined)
  const atStart = useStore((s) => (session ? s.pluginsAtStart[session.id] : undefined))
  const engine = session ? sessionEngine(session) : newEngine
  const roster = rosterOf(usePluginRead(engine, projectId, open && atStart === undefined))
  const on = atStart ?? (roster ? pluginsOn(roster) : 0)
  return (
    <button
      type="button"
      role="menuitem"
      className="add-opt"
      onClick={() => onOpen({ engine, ...(session ? { sessionId: session.id } : {}) })}
    >
      <Puzzle className="ao-ic" />
      <span className="ao-t">Plugins</span>
      <span className="ao-n">{on > 0 && `${on} on`}</span>
      <span className="ao-go" aria-hidden="true">
        ↗
      </span>
    </button>
  )
}
