// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunAgentTool, SmartRunAnswerOption, SmartRunPatch, SmartRunView } from '@shared/protocol'
import { trace } from '../../components/lib/trace'
import { selectionAfterRemoving } from '../term-items'
import type { EventHandlers, EventOf, Slice, StoreSet } from './kit'
import { runWorktreeOf } from '../../components/smartrun/runFolder'

const api = window.api
const log = trace('store')

const SMARTRUN_STEP_OUTPUT_CAP = 100_000
const capTail = (tail: string): string =>
  tail.length > SMARTRUN_STEP_OUTPUT_CAP ? tail.slice(-SMARTRUN_STEP_OUTPUT_CAP) : tail
const SMARTRUN_NARRATIVE_CAP = 100

export type SmartRunNarrativePart = { kind: 'text'; text: string } | { kind: 'tool'; tool: SmartRunAgentTool }

export interface SmartRunNarrativeBlock {
  who: 'you' | 'agent'
  text: string
  parts?: SmartRunNarrativePart[] | undefined
  done: boolean
  stream?: string | undefined
  candidates?: string[] | undefined
  options?: SmartRunAnswerOption[] | undefined
  error?: string | undefined
}

export type SmartRunPending = 'starting' | 'stopping' | 'restarting'

export interface SmartRunSlice {
  smartRuns: Record<string, SmartRunView[]>
  smartRunNarrative: Record<string, SmartRunNarrativeBlock[]>
  smartRunOutput: Record<string, string[]>
  smartRunStopOutput: Record<string, string>
  smartRunPending: Record<string, SmartRunPending>
  smartRunPopup: string | null
  smartRunConfirm: string | null
  newSmartRunFor: string | null

  loadSmartRuns(projectId: string): Promise<void>
  createSmartRun(projectId: string, name: string, description: string): Promise<string | null>
  updateSmartRun(runId: string, patch: SmartRunPatch): void
  deleteSmartRun(runId: string): void
  reanalyzeSmartRun(runId: string): void
  runSmartRun(runId: string): void
  stopSmartRun(runId: string): void
  restartSmartRun(runId: string): void
  openRunAddress(url: string): void
  steerSmartRun(runId: string, text: string): void
  answerSmartRun(runId: string, text: string): void
  openSmartRun(runId: string | null): void
  openSmartRunConfirm(runId: string | null): void
  openNewSmartRun(projectId: string | null): void
}

type AgentFrame = Pick<
  EventOf<'smartrun.analysis'>,
  'stream' | 'delta' | 'tool' | 'candidates' | 'options' | 'done' | 'error'
>

function appendAgent(blocks: SmartRunNarrativeBlock[], e: AgentFrame): SmartRunNarrativeBlock[] {
  const i = openBlockOf(blocks, e.stream)
  const open = blocks[i]
  if (open) return blocks.map((b, j) => (j === i ? mergeFrame(open, e) : b))
  if (!e.delta && !e.tool && !e.candidates && !e.options && !e.error) return blocks
  return [...blocks.slice(-SMARTRUN_NARRATIVE_CAP), mergeFrame({ who: 'agent', text: '', done: false }, e)]
}

function openBlockOf(blocks: SmartRunNarrativeBlock[], stream: string | undefined): number {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i]
    if (b && b.who === 'agent' && !b.done && b.stream === stream) return i
  }
  return -1
}

function withPart(parts: SmartRunNarrativePart[], e: AgentFrame): SmartRunNarrativePart[] {
  if (e.tool) return [...parts, { kind: 'tool', tool: e.tool }]
  if (!e.delta) return parts
  const last = parts[parts.length - 1]
  return last?.kind === 'text'
    ? [...parts.slice(0, -1), { kind: 'text', text: last.text + e.delta }]
    : [...parts, { kind: 'text', text: e.delta }]
}

function mergeFrame(block: SmartRunNarrativeBlock, e: AgentFrame): SmartRunNarrativeBlock {
  return {
    ...block,
    text: block.text + (e.delta ?? ''),
    parts: withPart(block.parts ?? [], e),
    done: !!e.done,
    ...(e.stream !== undefined ? { stream: e.stream } : {}),
    ...(e.candidates ? { candidates: e.candidates } : {}),
    ...(e.options ? { options: e.options } : {}),
    ...(e.error ? { error: e.error } : {})
  }
}

function sayYou(set: StoreSet, runId: string, text: string): void {
  set((s) => ({
    smartRunNarrative: {
      ...s.smartRunNarrative,
      [runId]: [...(s.smartRunNarrative[runId] ?? []).slice(-SMARTRUN_NARRATIVE_CAP), { who: 'you', text, done: true }]
    }
  }))
}

function settlePending(set: StoreSet, runId: string, pending: SmartRunPending): void {
  set((s) => {
    if (s.smartRunPending[runId] !== pending) return s
    const { [runId]: _p, ...smartRunPending } = s.smartRunPending
    return { smartRunPending }
  })
}

function restartRun(set: StoreSet, runId: string): void {
  log('restartSmartRun', { runId })
  set((s) => ({
    smartRunPending: { ...s.smartRunPending, [runId]: 'restarting' },
    smartRunOutput: { ...s.smartRunOutput, [runId]: [] },
    smartRunStopOutput: { ...s.smartRunStopOutput, [runId]: '' }
  }))
  void api
    .restartSmartRun(runId)
    .catch(() => {})
    .finally(() => settlePending(set, runId, 'restarting'))
}

export const createSmartRunSlice: Slice<SmartRunSlice> = (set, get) => ({
  smartRuns: {},
  smartRunNarrative: {},
  smartRunOutput: {},
  smartRunStopOutput: {},
  smartRunPending: {},
  smartRunPopup: null,
  smartRunConfirm: null,
  newSmartRunFor: null,

  loadSmartRuns: async (projectId) => {
    const runs = await api.listSmartRuns(projectId).catch(() => null)
    if (runs) set((s) => ({ smartRuns: { ...s.smartRuns, [projectId]: runs } }))
  },
  createSmartRun: async (projectId, name, description) => {
    log('createSmartRun', { projectId, name })
    const s = get()
    const own = s.sessions.find((x) => x.id === s.activeId)?.projectId === projectId
    const worktree = own ? runWorktreeOf(s, s.activeId) : undefined
    const res = await api.createSmartRun(projectId, name, description, worktree).catch(() => null)
    return res?.runId ?? null
  },
  updateSmartRun: (runId, patch) => {
    api.updateSmartRun(runId, patch).catch(() => {})
  },
  deleteSmartRun: (runId) => {
    api.deleteSmartRun(runId).catch(() => {})
    set((s) => {
      const { [runId]: _n, ...smartRunNarrative } = s.smartRunNarrative
      const { [runId]: _o, ...smartRunOutput } = s.smartRunOutput
      const { [runId]: _t, ...smartRunStopOutput } = s.smartRunStopOutput
      const { [runId]: _p, ...smartRunPending } = s.smartRunPending
      return {
        smartRunNarrative,
        smartRunOutput,
        smartRunStopOutput,
        smartRunPending,
        termSel: selectionAfterRemoving(s, { kind: 'run', id: runId }),
        ...(s.smartRunConfirm === runId ? { smartRunConfirm: null } : {}),
        ...(s.smartRunPopup === runId ? { smartRunPopup: null } : {})
      }
    })
  },
  reanalyzeSmartRun: (runId) => {
    log('reanalyzeSmartRun', { runId })
    api.reanalyzeSmartRun(runId).catch(() => {})
  },
  runSmartRun: (runId) => {
    log('runSmartRun', { runId })
    set((s) => ({
      smartRunPending: { ...s.smartRunPending, [runId]: 'starting' },
      smartRunOutput: { ...s.smartRunOutput, [runId]: [] },
      smartRunStopOutput: { ...s.smartRunStopOutput, [runId]: '' },
      smartRunConfirm: s.smartRunConfirm === runId ? null : s.smartRunConfirm
    }))
    void api
      .runSmartRun(runId)
      .catch(() => {})
      .finally(() => settlePending(set, runId, 'starting'))
  },
  stopSmartRun: (runId) => {
    log('stopSmartRun', { runId })
    set((s) => ({ smartRunPending: { ...s.smartRunPending, [runId]: 'stopping' } }))
    void api
      .stopSmartRun(runId)
      .catch(() => {})
      .finally(() => settlePending(set, runId, 'stopping'))
  },
  restartSmartRun: (runId) => restartRun(set, runId),
  openRunAddress: (url) => {
    const sessionId = get().activeId
    if (!sessionId) return void window.open(url)
    void get()
      .openLinkInBrowser(sessionId, url)
      .then((opened) => opened || window.open(url))
  },
  steerSmartRun: (runId, text) => {
    log('steerSmartRun', { runId })
    sayYou(set, runId, text)
    api.steerSmartRun(runId, text).catch(() => {})
  },
  answerSmartRun: (runId, text) => {
    log('answerSmartRun', { runId })
    sayYou(set, runId, text)
    api.answerSmartRun(runId, text).catch(() => {})
  },
  openSmartRun: (runId) => {
    log('openSmartRun', { runId })
    if (runId) get().showSide()
    set({ smartRunPopup: runId, smartRunConfirm: null })
  },
  openSmartRunConfirm: (runId) => {
    set({ smartRunConfirm: runId })
  },
  openNewSmartRun: (projectId) => {
    if (projectId) get().showSide()
    set({ newSmartRunFor: projectId })
  }
})

export const smartrunEvents: EventHandlers<
  'smartrun.list' | 'smartrun.analysis' | 'smartrun.output'
> = {
  'smartrun.list': (set, _get, e) => {
    set((s) => {
      let smartRunPending = s.smartRunPending
      for (const run of e.runs) {
        const pending = smartRunPending[run.id]
        const settled =
          (pending === 'starting' && run.status !== 'idle') ||
          (pending === 'stopping' && run.status !== 'running')
        if (settled) {
          const { [run.id]: _p, ...rest } = smartRunPending
          smartRunPending = rest
        }
      }
      return { smartRuns: { ...s.smartRuns, [e.projectId]: e.runs }, smartRunPending }
    })
  },

  'smartrun.analysis': (set, _get, e) => {
    set((s) => ({
      smartRunNarrative: {
        ...s.smartRunNarrative,
        [e.runId]: appendAgent(s.smartRunNarrative[e.runId] ?? [], e)
      }
    }))
  },

  'smartrun.output': (set, _get, e) => {
    set((s) => {
      if (e.stepIndex === 'stop') {
        const tail = capTail((s.smartRunStopOutput[e.runId] ?? '') + e.chunk)
        return { smartRunStopOutput: { ...s.smartRunStopOutput, [e.runId]: tail } }
      }
      const steps = [...(s.smartRunOutput[e.runId] ?? [])]
      steps[e.stepIndex] = capTail((steps[e.stepIndex] ?? '') + e.chunk)
      return { smartRunOutput: { ...s.smartRunOutput, [e.runId]: steps } }
    })
  }
}
