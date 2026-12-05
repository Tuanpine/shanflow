// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { SupportedModel } from '@shared/protocol'
import type { SessionTask, ThreadItem } from '../../store/types'
import { FileText } from '../icons'
import { modelFactLabel } from '../lib/model-label'
import { fullWindowTip } from '../lib/chords'
import { stopBackgroundShown } from '../lib/presence'
import { useNow } from '../lib/useNow'
import type { TaskKind } from '../../tasks/task-kind'
import { taskElapsedMs, taskIdleMs } from '../../tasks/task-status'
import { BgTaskFoot, type TaskFootActs } from './BgTaskFoot'
import { BgTaskHead } from './BgTaskHead'
import { BgTaskMeta, BgTaskRunState, Chev, deriveRunState, type RunState } from './BgTaskStates'
import { DelegatedTask } from './DelegatedTask'
import { ShellOutput, type ReadTaskOutput } from './OutputTail'
import { rosterRows } from '../../tasks/roster-view'
import { RosterRowView } from './RosterRowView'
import { taskInfo } from '../../tasks/roster-agents'
import { deriveTaskView, shellTask, taskLive, type TaskSessionData, type TaskView } from '../../tasks/task-view'

function NoTranscriptNote({
  kind,
  taskOnly,
  outputFile,
  result
}: {
  kind: TaskKind
  taskOnly: boolean
  outputFile: boolean
  result: boolean
}) {
  if (kind === 'command') return null
  const text = taskOnly
    ? `This task runs outside the thread — there’s no step-by-step transcript; its progress${outputFile ? ', result, and output file' : ' and result'} are below.`
    : kind === 'monitor'
      ? `This monitor watches outside the thread — there’s no step-by-step transcript; events it reports${outputFile ? ' and its output file' : ''} are below.`
      : `Its steps aren’t shown here — only the result it returned to the main agent${result ? ', below' : ''}.`
  return <div className="ad-note">{text}</div>
}

export interface TaskDetailActs extends Omit<TaskFootActs, 'onRedirect'> {
  onRedirect: (task: SessionTask, subject: string) => void
  onBack?: (() => void) | undefined
  onDrill: (taskId: string) => void
  onOutputFile: (path: string, e: React.MouseEvent) => void
  readOutput: ReadTaskOutput
}

export interface TaskDetailProps {
  data: TaskSessionData
  stack: string[]
  supportedModels: SupportedModel[]
  localRunning: boolean
  effort: string | undefined
  controls?: ReactNode
  renderTranscript: (items: ThreadItem[]) => ReactNode
  acts: TaskDetailActs
}

function OutputFile({ path, onOpen }: { path: string; onOpen: TaskDetailActs['onOutputFile'] }) {
  return (
    <div className="ad-outfile">
      <span className="ad-section-label">Output file</span>
      <button className="ad-outfile-open" data-tip={fullWindowTip(path)} onClick={(e) => onOpen(path, e)}>
        <FileText />
        <code>{path}</code>
      </button>
    </div>
  )
}

function TaskTop({ view, runState, now, model, effort }: { view: TaskView; runState: RunState; now: number; model: string | undefined; effort: string | undefined }) {
  const { liveTask, command, title, heading, meta } = view
  return (
    <div className="bt-top">
      {title !== heading && title !== command && <div className="bt-title">{title}</div>}
      {command !== undefined && <div className="bt-title mono">{command}</div>}
      <BgTaskMeta
        runState={runState}
        elapsedMs={liveTask ? taskElapsedMs(liveTask, now) : meta?.durationMs}
        idleMs={liveTask ? taskIdleMs(liveTask, now) : undefined}
        model={model}
        effort={effort}
        tokens={liveTask?.usage?.totalTokens ?? meta?.tokens}
      />
    </div>
  )
}

function useTaskScroll(currentId: string | undefined, liveRunning: boolean, length: number) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const latestStepRef = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    const step = latestStepRef.current
    if (!liveRunning && step && step.getBoundingClientRect().height >= el.clientHeight) {
      el.scrollTop += step.getBoundingClientRect().top - el.getBoundingClientRect().top
    } else {
      el.scrollTop = el.scrollHeight
    }
  }, [currentId])
  useEffect(() => {
    const el = scrollRef.current
    if (el && el.scrollHeight - el.scrollTop - el.clientHeight < 120) el.scrollTop = el.scrollHeight
  }, [length])
  return { scrollRef, latestStepRef }
}

export function TaskDetailView(props: TaskDetailProps) {
  const { data, stack, localRunning, acts } = props
  const live = taskLive(data, stack)
  const now = useNow(!!live && (live.liveRunning || live.ownedLive.length > 0))
  const [resultOpen, setResultOpen] = useState<boolean | null>(null)
  const { scrollRef, latestStepRef } = useTaskScroll(live?.currentId, !!live?.liveRunning, data.thread.length)

  const view = deriveTaskView(data, stack, live)
  if (!view) return null
  const { liveTask, kind, info, result } = view
  const runState = deriveRunState(liveTask, info?.status, now)
  const model = liveTask?.model ?? view.meta?.model
  const parked = stopBackgroundShown(data.tasks, localRunning)
  const ownedRows = rosterRows(view.owned.map((t) => taskInfo(t)), undefined, new Set())
  const outputFile = liveTask?.outputFile

  return (
    <div className="bt-detail">
      <BgTaskHead name={view.heading} parentName={view.parentName} onBack={acts.onBack} controls={props.controls} />
      <TaskTop view={view} runState={runState} now={now} model={model ? modelFactLabel(model, props.supportedModels) : undefined} effort={props.effort} />

      <div className="bt-body" ref={scrollRef}>
        {ownedRows.length > 0 && (
          <details className="bt-owned">
            <summary>
              <Chev />
              <span className="bt-owned-label">Started in the background</span>
              <span className="bt-owned-n">{ownedRows.length}</span>
            </summary>
            {ownedRows.map((r) => (
              <RosterRowView key={r.info.taskId} row={r} now={now} onOpen={acts.onDrill} />
            ))}
          </details>
        )}

        {view.prompt && <DelegatedTask prompt={view.prompt} />}

        {info?.hasRun || view.transcript.length > 0 ? (
          <div className="ad-transcript">{props.renderTranscript(view.transcript)}</div>
        ) : (
          <NoTranscriptNote kind={kind} taskOnly={view.taskOnly} outputFile={!!outputFile} result={!!result} />
        )}

        <BgTaskRunState
          runState={runState}
          liveTask={liveTask}
          parked={parked}
          result={result}
          kind={kind}
          settledMs={liveTask ? taskElapsedMs(liveTask, now) : view.meta?.durationMs}
          now={now}
          resultOpen={resultOpen}
          onResultToggle={setResultOpen}
          resultRef={latestStepRef}
        />

        <ShellOutput read={acts.readOutput} task={shellTask(view)} />

        {outputFile && <OutputFile path={outputFile} onOpen={acts.onOutputFile} />}
      </div>

      <BgTaskFoot
        liveTask={liveTask}
        ownedLive={view.ownedLive}
        tasks={data.tasks}
        parked={parked}
        acts={{ ...acts, onRedirect: (task) => acts.onRedirect(task, view.subject) }}
      />
    </div>
  )
}
