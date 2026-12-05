// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import { useStore, projectsForWorkspace } from '../store'
import { Plus, Search, BarChart } from './icons'
import { AccountFoot } from './sidebar/AccountFoot'
import { EngineUsageBox } from './sidebar/EngineUsageBox'
import { ProjectRow } from './sidebar/ProjectRow'
import { focusedProject } from '../store/slices/project-focus'
import { ScheduledNavRow } from './sidebar/ScheduledNavRow'
import { ListLabel, useSideFind } from './sidebar/SideFind'
import { startResize } from './sidebar/resize'
import { useAltPeek } from './sidebar/useAltPeek'
import { useSessionTree } from './sidebar/tree-nav'
import { trace } from './lib/trace'
import { chordAria, chordLabel } from './lib/chords'

const log = trace('sidebar')

export function Sidebar() {
  const allProjects = useStore((s) => s.projects)
  const allSessions = useStore((s) => s.sessions)
  const activeWorkspaceId = useStore((s) => s.activeWorkspaceId)
  const selectedProjectId = useStore((s) => s.selectedProjectId)
  const view = useStore((s) => s.view)
  const addProject = useStore((s) => s.addProject)
  const selectProject = useStore((s) => s.selectProject)
  const openNew = useStore((s) => s.openNew)
  const openSearch = useStore((s) => s.openSearch)
  const openDashboard = useStore((s) => s.openDashboard)
  const sessionSort = useStore((s) => s.sessionSort)
  const engAlways = useStore((s) => s.sessionEngineIcons === 'always')
  const firstRun = useStore((s) => s.firstRun)
  const focus = useStore(focusedProject)
  const tree = useSessionTree()
  const find = useSideFind(tree.focus)
  useAltPeek()

  const projects = useMemo(
    () => projectsForWorkspace(allProjects, activeWorkspaceId).filter((p) => !focus || p.id === focus),
    [allProjects, activeWorkspaceId, focus]
  )

  const q = find.q
  const visibleProjects = q
    ? projects.filter((p) => allSessions.some((s) => s.projectId === p.id && s.title.toLowerCase().includes(q)))
    : projects
  function newSession() {
    const pid = projects.some((p) => p.id === selectedProjectId)
      ? selectedProjectId!
      : projects[0]?.id
    if (!pid) {
      log('new-session', { action: 'addProject' })
      addProject()
      return
    }
    log('new-session', { projectId: pid })
    selectProject(pid)
    openNew()
  }

  return (
    <aside className={`sidebar${engAlways ? ' eng-always' : ''}`} data-region="sidebar" tabIndex={-1} onKeyDown={find.onKeyDown}>
      {}
      <div className="side-scroll">
        <nav className="nav">
          <button
            className="no-drag"
            onClick={newSession}
            disabled={projects.length === 0}
            aria-keyshortcuts={chordAria('newSession')}
          >
            <Plus />
            New session
            <span className="nav-key">{chordLabel('newSession')}</span>
          </button>
          <a
            className={view === 'history' ? 'active' : ''}
            onClick={openSearch}
            data-tip="Search all sessions"
            aria-keyshortcuts={chordAria('searchAll')}
          >
            <Search />
            Search
            <span className="nav-key">{chordLabel('searchAll')}</span>
          </a>
          <a
            className={view === 'dashboard' || view === 'usage' ? 'active' : ''}
            onClick={openDashboard}
            aria-keyshortcuts={chordAria('insights')}
          >
            <BarChart />
            Insights
            <span className="nav-key">{chordLabel('insights')}</span>
          </a>
          <ScheduledNavRow />
        </nav>

        {!firstRun && <ListLabel find={find} />}

        {}
        <div
          ref={tree.ref}
          hidden={firstRun}
          className={`projects${sessionSort === 'none' ? ' manual' : ''}`}
          role="tree"
          aria-label="Sessions"
          onKeyDown={tree.onKeyDown}
          onFocus={tree.onFocus}
          onBlur={tree.onBlur}
        >
          {projects.length === 0 && <p className="side-none">No projects yet.</p>}
          {q && visibleProjects.length === 0 && <p className="side-none">No sessions match.</p>}
          {visibleProjects.map((p) => (
            <ProjectRow key={p.id} project={p} filter={q} />
          ))}
        </div>
      </div>

      <EngineUsageBox />
      <AccountFoot />

      <div className="sidebar-resizer no-drag" onMouseDown={startResize} />
    </aside>
  )
}
