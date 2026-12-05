// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { Project } from '@shared/protocol'
import { useStore } from '../../store'
import { sessionStatus } from '../../store/session-status'
import { atRest } from '../lib/burn'
import { effectiveStatus } from '../lib/presence'
import { removeProjectBody, scheduledTasksIn } from '../titlebar/remove-workspace-copy'
import { ConfirmSheet, factsLine } from './FamilySheets'
import { trace } from '../lib/trace'

const log = trace('sidebar')

export function useProjectTasks(projectId: string): number {
  return useStore((s) => scheduledTasksIn(s.schedules, new Set([projectId])))
}

export function useRemoveProject(project: Project): { remove: () => void; sheet: React.ReactNode } {
  const removeProject = useStore((s) => s.removeProject)
  const tasks = useProjectTasks(project.id)
  const [asking, setAsking] = useState(false)
  return {
    remove: () => (tasks > 0 ? setAsking(true) : void removeProject(project.id)),
    sheet: asking ? <RemoveProjectSheet project={project} onClose={() => setAsking(false)} /> : null
  }
}

export function RemoveProjectSheet({ project, onClose }: { project: Project; onClose: () => void }) {
  const removeProject = useStore((s) => s.removeProject)
  const tasks = useProjectTasks(project.id)
  const { sessions, running } = useStore(
    useShallow((s) => {
      const own = s.sessions.filter((x) => x.projectId === project.id)
      const live = own.filter((x) => !atRest(effectiveStatus(sessionStatus(s, x.id) ?? x.status, s.tasks[x.id])))
      return { sessions: own.length, running: live.length }
    })
  )
  return (
    <ConfirmSheet
      label="Remove project"
      head={`Remove “${project.name}”?`}
      body={factsLine(removeProjectBody(sessions, tasks, running))}
      danger={{
        label: 'Remove',
        run: () => {
          log('project-remove', { projectId: project.id, tasks })
          void removeProject(project.id)
        }
      }}
      onClose={onClose}
    />
  )
}
