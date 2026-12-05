// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type {
  AgentEngine,
  PermissionMode,
  ScheduleAction,
  ScheduleDraft,
  ScheduledTask,
  ScheduleFacts,
  ScheduleProposal,
  Session,
  SessionOptions
} from '@shared/protocol'
import { sessionEngine } from '@shared/codex'
import { frequency } from '@shared/schedule-time'
import type { ProjectStore } from '../../ports'
import type { SavePlan } from '../../schedule/schedule-types'

export interface ProposalContext {
  session: Session
  options: Pick<SessionOptions, 'model' | 'permissionMode'>
  projects: Pick<ProjectStore, 'getProject'>
  now: number
}

export const displayName = (task: Pick<ScheduledTask, 'name' | 'prompt'>): string =>
  task.name || (task.prompt.trim().split('\n')[0] ?? '')

export function saveProposal(action: ScheduleAction, plan: SavePlan, id: string | undefined, ctx: ProposalContext): ScheduleProposal {
  return {
    action,
    after: factsOf(plan.task, ctx),
    ...(plan.before ? { before: factsOf(plan.before, ctx) } : {}),
    ...(plan.bypassDropped ? { bypassDropped: true } : {}),
    draft: formDraft(plan.task, id)
  }
}

export function deleteProposal(task: ScheduledTask, ctx: ProposalContext): ScheduleProposal {
  return {
    action: 'delete',
    after: factsOf(task, ctx),
    ...(task.enabled ? {} : { paused: true }),
    draft: formDraft(task, task.id)
  }
}

function factsOf(task: ScheduledTask, ctx: ProposalContext): ScheduleFacts {
  return {
    name: displayName(task),
    prompt: task.prompt,
    when: task.when,
    frequency: frequency(task.when, ctx.now, task.enabledAt),
    projectName: ctx.projects.getProject(task.projectId)?.name ?? '',
    ...runsOn(task, ctx),
    ...(task.expiresAt === undefined ? {} : { endsAt: task.expiresAt })
  }
}

function runsOn(task: ScheduledTask, ctx: ProposalContext): { engine: AgentEngine; model?: string; permissionMode: PermissionMode } {
  if (task.target.kind === 'session')
    return { engine: sessionEngine(ctx.session), model: ctx.options.model, permissionMode: ctx.options.permissionMode }
  return {
    engine: task.engine ?? sessionEngine(ctx.session),
    ...(task.model ? { model: task.model } : {}),
    permissionMode: task.permissionMode ?? ctx.options.permissionMode
  }
}

function formDraft(task: ScheduledTask, id: string | undefined): ScheduleDraft {
  const { projectId, name, prompt, when, target, engine, model, effort, permissionMode } = task
  return { id, projectId, name, prompt, when, target, engine, model, effort, permissionMode }
}
