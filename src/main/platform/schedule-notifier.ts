// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BrowserWindow, Notification } from 'electron'
import type { RunWhy, ScheduledRun, ScheduledTask } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { formatClock } from '@shared/schedule-time'
import type { ScheduleNotifier } from '../ports'

export interface ScheduleNoticeDeps {
  enabled(): boolean
  open(sessionId: string | undefined): void
  sessionExists(sessionId: string): boolean
}

const notices = new Set<Notification>()

export function scheduleNotifier(deps: ScheduleNoticeDeps): ScheduleNotifier {
  return {
    runProblem: (task, run) => {
      if (process.env.E2E_HEADLESS === '1' || BrowserWindow.getFocusedWindow()) return
      if (!deps.enabled() || !Notification.isSupported()) return
      const notice = new Notification(scheduleNotice(task, run))
      notices.add(notice)
      notice.on('click', () => {
        notices.delete(notice)
        deps.open(run.sessionId && deps.sessionExists(run.sessionId) ? run.sessionId : undefined)
      })
      notice.show()
    }
  }
}

export function scheduleNotice(task: ScheduledTask, run: ScheduledRun): { title: string; body: string } {
  const name = task.name || 'Repeat'
  const title =
    run.outcome === 'skipped' ? `${name} was skipped` : run.outcome === 'failed' ? `${name} failed` : `${name} didn't start`
  return { title, body: reason(run.why) }
}

function reason(why: RunWhy | undefined): string {
  switch (why?.kind) {
    case 'previous-still-running':
      return 'Its last run is still going.'
    case 'signed-out':
      return `${ENGINE_NAME[why.engine]} is signed out.`
    case 'usage-limit':
      return `${ENGINE_NAME[why.engine]} is at its usage limit${why.resetsAt ? ` until ${formatClock(why.resetsAt)}` : ''}.`
    case 'engine-unavailable':
      return `${ENGINE_NAME[why.engine]} isn't available.`
    case 'model-unavailable':
      return `${why.model} is no longer offered.`
    case 'folder-missing':
      return 'The project folder is missing.'
    case 'bypass-not-allowed':
      return 'The session is in Bypass.'
    case 'app-quit':
      return 'ShanFlow quit mid-run.'
    default:
      return 'The session ended on an error.'
  }
}
