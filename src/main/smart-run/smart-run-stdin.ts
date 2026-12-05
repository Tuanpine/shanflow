// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentEvent, ModelId, SmartRunAnswerOption } from '@shared/protocol'
import type { SmartRunAssist } from './advisor'
import type { LiveRun } from './smart-run-types'
import { openReply } from './smart-run-reply'

const PROMPT_TAIL_CAP = 2_000
const PROMPT_QUIET_MS = 1_200

const PROMPT_PATTERNS = [
  /\((?:y\/n|y\/N|Y\/n|yes\/no)\)[\s:]*$/i,
  /\[(?:y\/n|y\/N|Y\/n|yes\/no)\][\s:]*$/i,
  /\?\s*$/,
  /(?:password|passphrase|username|token|port|select|choose|enter|input|overwrite|continue|proceed)[^:\n]{0,40}:\s*$/i,
  /\[[A-Za-z0-9 .-]+(?:\/[A-Za-z0-9 .-]+)+\]\s*:?\s*$/,
  /\([^()]*default[^()]*\)\s*:?\s*$/i
]

export interface SmartRunStdinHost {
  emit: (e: AgentEvent) => void
  snapshot: (projectId: string) => void
  isCurrent: (runId: string, entry: LiveRun) => boolean
  recordRelayedAnswer: (entry: LiveRun, text: string) => void
  helperModel: () => ModelId
  proposeAnswers: (model: ModelId, prompt: string, outputTail: string) => Promise<SmartRunAssist | null>
}

export class SmartRunStdin {
  private answerMemo = new Map<string, Map<string, SmartRunAssist>>()

  public constructor(private host: SmartRunStdinHost) {}

  public arm(projectId: string, runId: string, entry: LiveRun): void {
    if (entry.promptTimer) clearTimeout(entry.promptTimer)
    entry.promptTimer = setTimeout(() => {
      entry.promptTimer = undefined
      if (!this.host.isCurrent(runId, entry) || entry.stopping || entry.awaitingPrompt) return
      const tailLine = entry.tail.slice(entry.tail.lastIndexOf('\n') + 1).trim()
      if (!tailLine || !PROMPT_PATTERNS.some((p) => p.test(tailLine))) return
      entry.awaitingPrompt = tailLine
      this.host.snapshot(projectId)
      void this.runProposeAnswers(projectId, runId, entry, tailLine)
    }, PROMPT_QUIET_MS)
    entry.promptTimer.unref()
  }

  public clear(entry: LiveRun): void {
    if (entry.promptTimer) clearTimeout(entry.promptTimer)
    entry.promptTimer = undefined
    entry.awaitingPrompt = undefined
  }

  public answer(entry: LiveRun, text: string): void {
    if (!entry.awaitingPrompt) return
    entry.awaitingPrompt = undefined
    entry.child.write(text + '\n')
    this.host.recordRelayedAnswer(entry, text)
    this.host.snapshot(entry.record.projectId)
  }

  public forget(runId: string): void {
    this.answerMemo.delete(runId)
  }

  private async runProposeAnswers(
    projectId: string,
    runId: string,
    entry: LiveRun,
    prompt: string
  ): Promise<void> {
    const memoed = this.answerMemo.get(runId)?.get(prompt)
    const assist =
      memoed ??
      (await this.host
        .proposeAnswers(this.host.helperModel(), prompt, entry.tail.slice(-PROMPT_TAIL_CAP))
        .catch(() => null))
    if (!this.host.isCurrent(runId, entry) || entry.awaitingPrompt !== prompt) return
    if (assist && !memoed) {
      const perRun = this.answerMemo.get(runId) ?? new Map<string, SmartRunAssist>()
      perRun.set(prompt, assist)
      this.answerMemo.set(runId, perRun)
    }
    const fallback = fallbackAnswers(prompt)
    const options = assist?.options?.length ? assist.options : fallback
    openReply(this.host.emit, { projectId, runId }, 'prompt-assist')({
      delta:
        assist?.intro ??
        'The run is blocked on input — pick an answer, or use your own words below, and I will relay it.',
      options,
      done: true
    })
  }
}

export function fallbackAnswers(prompt: string): SmartRunAnswerOption[] {
  const yn = /[([](y(?:es)?)\/(n(?:o)?)[)\]]/i.exec(prompt)
  if (!yn) return []
  return [
    { key: yn[1] ?? '', label: 'yes', detail: 'Answer the prompt affirmatively.' },
    { key: yn[2] ?? '', label: 'no', detail: 'Decline — the run continues with the default.' }
  ]
}
