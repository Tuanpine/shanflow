// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Options, Query, SDKUserMessage } from '@anthropic-ai/claude-agent-sdk'
import type { InputQueue } from '../../input-queue'
import { readTranscript, seedPlanFromTranscript, transcriptPath } from '../../transcript'
import { buildUserMessage, logImageTurn } from '../messages'
import { createMessageBus } from '../message-bus'
import { createBrowserServer } from '../browser-tools'
import { createTerminalServer } from '../terminal-tools'
import { createComputerServer } from '../computer-tools'
import { logger } from '../../platform/logger'
import type { StartTurnParams } from '../types'
import { buildTurnOptions } from './options'
import { TurnUsage } from './usage'
import { createCanUseTool } from './can-use-tool'
import { AsideResponder } from './aside-responder'
import { ContextMeter, type ContextUsageLite } from './context-meter'
import { GenerationTracker, type GenerationEnd } from './generations'
import { ActionTracker } from './actions'
import { MessageRouter } from './route'
import { ChangePointTracker } from './checkpoints'
import type { TurnTiming } from './timing'
import type { BackgroundTaskTracker } from './background-tasks'
import type { ApiActivity, PlanUsageMemory } from '../plan-usage'
import { LiveHandleControls } from './live-handle-controls'
import { LiveSettings } from './live-settings'

const tlog = logger('agent/turn')

export interface CollaboratorSeed {
  params: StartTurnParams
  emit: StartTurnParams['emit']
  timing: TurnTiming
  abort: AbortController
  bgTasks: BackgroundTaskTracker
  apiActivity: ApiActivity
  planUsage: PlanUsageMemory
  input: InputQueue<SDKUserMessage>
  handle: () => Query | undefined
  stderrTail: () => string
  onStderr: (chunk: string) => void
  onSdkInit: (agentSessionId: string) => void
  onCommandLifecycle: (state: string, uuid: string) => void
}

export interface TurnCollaborators {
  usage: TurnUsage
  meter: ContextMeter
  generations: GenerationTracker
  actions: ActionTracker
  checkpoints: ChangePointTracker
  router: MessageRouter
  aside: AsideResponder
  settings: LiveSettings
  controls: LiveHandleControls
  options: Options
}

export function seedMessage(params: StartTurnParams): SDKUserMessage | undefined {
  if (params.revive) return undefined
  const { prompt, images } = params
  if (images?.length) logImageTurn(images)
  return buildUserMessage(prompt, images, params.resume ?? '')
}

export function buildTurnCollaborators(seed: CollaboratorSeed): TurnCollaborators {
  const { params, emit } = seed
  const { sessionId, cwd } = params
  const skillNames = (): Set<string> => params.listSkillNames?.(cwd) ?? new Set<string>()
  const settings = new LiveSettings(seed.handle, params)
  const controls = new LiveHandleControls(seed.handle, {
    sessionId,
    apiActivity: seed.apiActivity,
    planUsage: seed.planUsage,
    skillNames
  })
  const usage = new TurnUsage(sessionId)
  const meter = new ContextMeter({
    emit,
    sessionId,
    log: (m) => tlog.info(`[${sessionId.slice(0, 8)}] ${m}`),
    getContextUsage: async () => (await seed.handle()?.getContextUsage()) as ContextUsageLite | undefined,
    getPlanUsage: () => controls.planUsage(),
    isStale: () => seed.abort.signal.aborted,
    onAutoCompactAt: params.onAutoCompactAt
  })
  const generations = new GenerationTracker(
    {
      emit,
      status: params.status,
      sessionId,
      onTurnComplete: params.onTurnComplete,
      logTiming: (end) => logTiming(seed, usage, meter, end),
      drainInput: () => seed.input.drain()
    },
    !params.revive
  )
  const actions = new ActionTracker({
    emit,
    sessionId,
    cwd,
    taskMap: new Map(),
    onExitPlanModeResolved: params.onExitPlanModeResolved
  })
  const checkpoints = new ChangePointTracker({
    sessionId,
    cwd,
    onAnchor: (uuid) => generations.anchorHead(uuid),
    onPoint: (point) => params.onChangePoint?.(point)
  })
  const router = buildRouter(seed, { usage, meter, generations, actions, settings, skillNames })
  const aside = new AsideResponder({
    sessionId,
    getHandle: seed.handle,
    isBusy: () => generations.hasPendingTurns() || seed.bgTasks.size > 0
  })
  const options = buildOptions(seed, settings, router)
  return { usage, meter, generations, actions, checkpoints, router, aside, settings, controls, options }
}

export async function seedResumedPlan({ cwd, resume }: StartTurnParams, actions: ActionTracker): Promise<void> {
  if (!resume) return
  let raw: string
  try {
    raw = readTranscript(transcriptPath(cwd, resume))
  } catch {
    return
  }
  const seed = await seedPlanFromTranscript(raw)
  actions.seedPlan(seed.taskMap, seed.list)
}

function logTiming(seed: CollaboratorSeed, usage: TurnUsage, meter: ContextMeter, end: GenerationEnd): void {
  const { params, timing } = seed
  timing.log({
    resume: !!params.resume,
    model: params.model,
    cacheReadTokens: usage.cacheReadTokens,
    inputTokens: usage.inputTokens,
    cacheCreationTokens: usage.cacheCreationTokens,
    outputTokens: meter.outputTokens() || undefined
  })
  if (timing.sawInit() || end === 'stopped' || end === 'undelivered') return
  const tail = seed.stderrTail().trim()
  tlog.warn(`[${params.sessionId.slice(0, 8)}] turn produced no frames — child stderr:`, tail || '(none)')
}

interface RouterParts {
  usage: TurnUsage
  meter: ContextMeter
  generations: GenerationTracker
  actions: ActionTracker
  settings: LiveSettings
  skillNames: () => Set<string>
}

function buildRouter(seed: CollaboratorSeed, p: RouterParts): MessageRouter {
  const { params, timing } = seed
  return new MessageRouter({
    emit: seed.emit,
    status: params.status,
    sessionId: params.sessionId,
    params,
    usage: p.usage,
    meter: p.meter,
    generations: p.generations,
    actions: p.actions,
    requestedModel: () => p.settings.model(),
    skillNames: p.skillNames,
    markFirstToken: () => timing.markFirst(),
    onCommandLifecycle: seed.onCommandLifecycle,
    onSdkInit: (agentSessionId) => {
      timing.markInit()
      seed.onSdkInit(agentSessionId)
      params.onAgentSessionId(agentSessionId)
    }
  })
}

function buildOptions(seed: CollaboratorSeed, settings: LiveSettings, router: MessageRouter): Options {
  const { params } = seed
  return buildTurnOptions(params, {
    bypass: params.permissionMode === 'bypass',
    sdkModel: params.model,
    canUseTool: createCanUseTool(params, () => settings.permissionMode()),
    messageBus: createMessageBus(params.appTools, params.sessionId),
    browser: createBrowserServer(params.appTools, params.sessionId),
    terminal: createTerminalServer(params.appTools, params.sessionId),
    computer: createComputerServer(params.appTools, params.sessionId),
    abort: seed.abort,
    onStderr: seed.onStderr,
    onCompactSummary: (summary) => router.onCompactSummary(summary)
  })
}
