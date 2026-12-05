// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import { useStore } from '../../store'
import { tasksDetailId, workflowDrillId } from '../../store/helpers'
import { overlayAbove } from '../../store/surface-ladder'
import { toolInWindow } from '../../store/tool-scope'
import { focusComposer } from '../lib/composerRecovery'
import { WorkflowDrill } from './AgentDrillIn'
import { BgTaskDetail } from './BgTaskDetail'
import { BgTasksList } from './BgTasksList'

function claimed(e: KeyboardEvent, root: HTMLElement | null): boolean {
  return e.key !== 'Escape' || e.defaultPrevented || overlayAbove(useStore.getState(), 'agent') || !!root?.querySelector('.vm.open, .stop-pop')
}

function useTasksEscape(root: React.RefObject<HTMLElement | null>, over: boolean): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (claimed(e, root.current)) return
      const inside = root.current?.contains(document.activeElement) === true
      if (!over && !inside) return
      e.preventDefault()
      e.stopPropagation()
      if (over) useStore.getState().closeTasks()
      else focusComposer()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [root, over])
}

export function BgTasksSurface() {
  const runId = useStore(workflowDrillId)
  const full = useStore((s) => s.workflowFull)
  const detailId = useStore(tasksDetailId)
  const over = useStore((s) => s.tasksAt !== null)
  const held = useStore((s) => toolInWindow(s, 'tasks'))
  const rootRef = useRef<HTMLElement>(null)
  useTasksEscape(rootRef, over)
  useEffect(() => {
    if (held) useStore.getState().dismissTool('tasks')
  }, [held])
  if (held) return null
  return (
    <section ref={rootRef} className="bt-frame facet" aria-label="Background tasks">
      {runId && !full ? <WorkflowDrill runId={runId} /> : detailId ? <BgTaskDetail /> : <BgTasksList />}
    </section>
  )
}
