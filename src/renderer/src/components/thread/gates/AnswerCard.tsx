// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AgentQuestion } from '@shared/protocol'
import { IconCopyButton } from '../prose/CopyButton'
import { PromptTime } from '../turn/PromptTime'

export function AnswerCard({
  questions,
  answers,
  at
}: {
  questions: AgentQuestion[]
  answers: string[][]
  at?: number | undefined
}) {
  const pairs = questions.map((q, i) => ({ q: q.question, a: (answers[i] ?? []).join(', ') }))
  return (
    <div className="answer-turn">
      <div className="utwrap">
        <div className="ub-row">
          <div className="prompt-block">
            <div className="user-bubble is-answer">
              {pairs.map((p, i) => (
                <div key={i} className="qa">
                  <span className="q">{p.q}</span>
                  <span className="a">{p.a}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="prompt-acts">
          {at !== undefined && <PromptTime at={at} />}
          <span className="ta-group">
            <IconCopyButton
              className="ta-btn"
              label="Copy answer"
              tip="Copy answer"
              getText={() => pairs.map((p) => `${p.q}\n${p.a}`).join('\n\n')}
            />
          </span>
        </div>
      </div>
    </div>
  )
}
