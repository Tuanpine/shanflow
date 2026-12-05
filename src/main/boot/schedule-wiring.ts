// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, QuitFacts } from '@shared/protocol'
import type { Ports } from '../ports'
import type { ScheduleIpc } from '../ipc/handler-context'
import type { SessionManager } from '../session/session-manager'
import { ScheduleService } from '../schedule/schedule-service'
import { ScheduleClock } from '../platform/schedule-clock'
import { scheduleNotifier } from '../platform/schedule-notifier'

export interface ScheduleWiring {
  readonly ipc: ScheduleIpc
  readonly clock: ScheduleClock
  quitFacts(): QuitFacts
}

type ScheduleManager = Pick<SessionManager, 'attachScheduler' | 'connectScheduler' | 'quitFacts' | 'gates'>

export interface ScheduleWiringDeps {
  ports: Pick<Ports, 'schedules' | 'settings' | 'sessionStore'>
  manager: ScheduleManager
  emit(event: AgentEvent): void
  open(sessionId: string | undefined): void
  modelSupported?: (model: string) => boolean
}

export function wireSchedules({ ports, manager, emit, open, modelSupported }: ScheduleWiringDeps): ScheduleWiring {
  const service = new ScheduleService({
    store: ports.schedules!,
    launcher: manager.attachScheduler(modelSupported),
    notifier: scheduleNotifier({
      enabled: () => ports.settings.getSettings().notifyOnNeedsYou,
      open,
      sessionExists: (id) => !!ports.sessionStore.getSession(id)
    }),
    emit: (schedules) => emit({ type: 'schedules.changed', schedules })
  })
  service.recover()
  manager.connectScheduler(service)
  return {
    ipc: {
      list: () => service.list(),
      save: (draft, source) => service.save(draft, source),
      delete: (id) => service.delete(id),
      setEnabled: (id, enabled) => service.setEnabled(id, enabled),
      runNow: (id) => service.runNow(id),
      removeForProjects: (ids) => service.removeForProjects(ids),
      answerProposal: (requestId, answer) => manager.gates.answerSchedule(requestId, answer)
    },
    clock: new ScheduleClock((mode) => service.fireDue(mode)),
    quitFacts: () => ({ ...manager.quitFacts(), ...service.quitFacts() })
  }
}
