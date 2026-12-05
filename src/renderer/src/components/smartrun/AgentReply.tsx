// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunAgentTool, SmartRunView } from '@shared/protocol'
import type { SmartRunNarrativeBlock, SmartRunNarrativePart } from '../../store/slices/smartrun'
import { useStore } from '../../store'
import { CodeSourceContext, MarkdownText } from '../thread/MarkdownText'
import { focusComposer } from '../dock/terminal/terminalTool'
import { Dot, FactDot, FactGap } from '../lib/FactDot'

function StepLink({ run, step }: { run: SmartRunView; step: number }): React.JSX.Element {
  const jump = useStore((s) => s.jumpToRunStep)
  return (
    <button type="button" className="obj" onClick={() => jump(run.id, step)}>
      step {step + 1}
      <FactDot />
      {run.steps[step]}
    </button>
  )
}

function sourceOf(run: SmartRunView): (lang: string) => React.ReactNode {
  return (lang) => {
    const m = /^output-(\d+|all)$/.exec(lang)
    if (!m) return null
    const step = m[1] === 'all' ? null : Number(m[1]) - 1
    if (step === null || !run.steps[step]) return 'From the run'
    return (
      <>
        From <StepLink run={run} step={step} />
      </>
    )
  }
}

function Icon({ d }: { d: string[] }): React.JSX.Element {
  return (
    <svg viewBox="0 0 16 16" strokeWidth={1.4} aria-hidden="true">
      {d.map((p) => (
        <path key={p} d={p} />
      ))}
    </svg>
  )
}

const FILE = ['M4 1.8h5.2L12.5 5v9.2H4z', 'M9 1.8V5h3.5']
const SEARCH = ['M7 2.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9z', 'M10.3 10.3L13.5 13.5']
const OUTPUT = ['M2.5 3.5h11v9h-11z', 'M5 7l2 1.5L5 10M8.5 10h2.5']
const BOX = ['M2.5 4h11v8h-11z', 'M5 8h6M8 6v4']

function AgentToolRow({ run, tool }: { run: SmartRunView; tool: SmartRunAgentTool }): React.JSX.Element {
  const openFile = useStore((s) => s.openFile)
  const openSmartRun = useStore((s) => s.openSmartRun)
  if (tool.kind === 'read')
    return (
      <div className="srun-trow">
        <Icon d={FILE} />
        Read
        <button type="button" className="obj" data-tip={tool.path} onClick={() => openFile(tool.path)}>
          {tool.path}
        </button>
      </div>
    )
  if (tool.kind === 'search')
    return (
      <div className="srun-trow">
        <Icon d={SEARCH} />
        Searched <code className="pat">{tool.pattern}</code>
      </div>
    )
  if (tool.kind === 'output')
    return (
      <div className="srun-trow">
        <Icon d={OUTPUT} />
        <span>
          Read output
          <FactGap />
          <Dot />{' '}
        </span>
        {tool.step !== null && run.steps[tool.step] ? <StepLink run={run} step={tool.step} /> : <span>all steps</span>}
      </div>
    )
  return (
    <div className="srun-trow">
      <Icon d={BOX} />
      <span>
        Put in the message box
        <FactGap />
        <Dot />{' '}
      </span>
      <span className="q">{tool.lines === 1 ? '1 line' : `${tool.lines} lines`}</span>
      <button
        type="button"
        className="go"
        data-tip="Close this and go to the message box"
        onClick={() => {
          openSmartRun(null)
          requestAnimationFrame(focusComposer)
        }}
      >
        Show
      </button>
    </div>
  )
}

function AgentPart({ run, part, live }: { run: SmartRunView; part: SmartRunNarrativePart; live: boolean }): React.JSX.Element {
  if (part.kind === 'tool') return <AgentToolRow run={run} tool={part.tool} />
  return (
    <div className="srun-prose md">
      <MarkdownText text={part.text} streaming={live} />
    </div>
  )
}

export function NarrativeBlock({
  block,
  run,
  onEscape
}: {
  block: SmartRunNarrativeBlock
  run: SmartRunView
  onEscape: () => void
}): React.JSX.Element {
  const updateSmartRun = useStore((s) => s.updateSmartRun)
  const answerSmartRun = useStore((s) => s.answerSmartRun)

  if (block.who === 'you') return <div className="srun-you">{block.text}</div>
  const parts = block.parts ?? (block.text ? [{ kind: 'text' as const, text: block.text }] : [])
  return (
    <div className="srun-reply">
      <CodeSourceContext.Provider value={sourceOf(run)}>
        {parts.map((part, i) => (
          <AgentPart key={i} run={run} part={part} live={!block.done && i === parts.length - 1} />
        ))}
      </CodeSourceContext.Provider>
      {!block.done && <span className="sdots">···</span>}
      {block.error && <div className="srun-error">✗ {block.error}</div>}
      {block.candidates && block.candidates.length > 0 && (
        <div className="q-options srun-candidates">
          {block.candidates.map((cmd, i) => (
            <button
              key={cmd}
              className="q-opt"
              disabled={run.steps.length > 0}
              data-tip="Use as start command"
              onClick={() => updateSmartRun(run.id, { steps: [cmd] })}
            >
              <span className="q-opt-label">
                <span className="q-opt-key num">{i + 1}</span>
                <code>{cmd}</code>
              </span>
            </button>
          ))}
          <button className="q-opt" disabled={run.steps.length > 0} onClick={onEscape}>
            <span className="q-opt-label">
              <span className="q-opt-key">…</span>
              <span>Other — type the command in the steer box below</span>
            </span>
          </button>
        </div>
      )}
      {block.options && block.options.length > 0 && (
        <div className="q-options srun-answers">
          {block.options.map((opt) => (
            <button
              key={opt.key}
              className="q-opt"
              disabled={!run.awaitingInput}
              data-tip="Send to run"
              onClick={() => answerSmartRun(run.id, opt.key)}
            >
              <span className="q-opt-label">
                <span className="q-opt-key">{opt.key}</span>
                <code>{opt.label}</code>
              </span>
              {opt.detail && <span className="q-opt-desc">{opt.detail}</span>}
            </button>
          ))}
          <button className="q-opt" disabled={!run.awaitingInput} onClick={onEscape}>
            <span className="q-opt-label">
              <span className="q-opt-key">…</span>
              <span>Something else — tell me in the steer box below</span>
            </span>
          </button>
        </div>
      )}
    </div>
  )
}
