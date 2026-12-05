// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import type { AgentQuestion } from '@shared/protocol'
import { directInput, otherAllowed } from './question-draft'
import { useFocusOnAct } from './card-keys'

export const SECRET_NOTE = 'Sent to the agent as typed, and kept in Codex’s session history.'

export function QuestionOther({
  q,
  on,
  text,
  onToggle,
  onText
}: {
  q: AgentQuestion
  on: boolean
  text: string
  onToggle: () => void
  onText: (value: string) => void
}) {
  const inputRef = useRef<HTMLInputElement & HTMLTextAreaElement>(null)
  const direct = directInput(q)
  const shown = otherAllowed(q) && (on || direct)
  useEffect(() => {
    if (shown && q.secret) inputRef.current!.value = text
  }, [shown])
  useFocusOnAct(inputRef, shown)
  if (!otherAllowed(q)) return null
  const field = {
    ref: inputRef,
    placeholder: q.secret ? 'Enter the value…' : 'Tell the agent what you want',
    'aria-label': 'Your answer',
    onChange: (e: { target: { value: string } }) => onText(e.target.value)
  }
  const n = q.options.length + 1
  return (
    <>
      {!direct && (
        <button
          type="button"
          className={`dc-opt${on ? ' sel' : ''}`}
          aria-pressed={on}
          aria-keyshortcuts={String(n)}
          onClick={onToggle}
        >
          <span className="n">{n}</span>
          <span>Something else…</span>
        </button>
      )}
      {shown &&
        (q.secret ? (
          <input {...field} className="dc-line q-other" type="password" autoComplete="off" spellCheck={false} />
        ) : (
          <textarea {...field} className="dc-area q-other" value={text} />
        ))}
      {q.secret && shown && <div className="dc-note q-secret-note">{SECRET_NOTE}</div>}
    </>
  )
}
