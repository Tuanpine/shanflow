// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { SessionTask, TaskOutputTail } from '@shared/protocol'
import { formatBytes } from '../../fileviewer/bytes'
import { plainTerminalText } from '../../tasks/terminal-text'
import { isTaskRunning } from '../../tasks/task-status'

const POLL_MS = 1500
const FOLLOW_PX = 24

export type ReadTaskOutput = (taskId: string) => Promise<TaskOutputTail | null>

export function useTaskOutputTail(read: ReadTaskOutput, taskId: string | undefined, live: boolean): TaskOutputTail | null {
  const [got, setGot] = useState<{ id: string; tail: TaskOutputTail }>()
  useEffect(() => {
    if (!taskId) return
    let current = true
    const pull = (): void =>
      void read(taskId)
        .catch(() => null)
        .then((tail) => {
          if (current && tail) setGot({ id: taskId, tail })
        })
    pull()
    const timer = live ? setInterval(pull, POLL_MS) : undefined
    return () => {
      current = false
      clearInterval(timer)
    }
  }, [taskId, live])
  return got && got.id === taskId ? got.tail : null
}

export function ShellOutput({ read, task }: { read: ReadTaskOutput; task: SessionTask | undefined }) {
  const live = isTaskRunning(task)
  const tail = useTaskOutputTail(read, task?.taskId, live)
  return tail && <OutputTail tail={tail} live={live} />
}

export function OutputTail({ tail, live }: { tail: TaskOutputTail; live: boolean }) {
  const text = plainTerminalText(tail.output, tail.truncated)
  const preRef = useRef<HTMLPreElement>(null)
  const follow = useRef(true)
  useLayoutEffect(() => {
    const el = preRef.current
    if (el && follow.current) el.scrollTop = el.scrollHeight
  }, [text])
  return (
    <section className="bt-tail" aria-label="Output">
      <div className="bt-tail-head">
        <span className="ad-section-label">Output</span>
        {tail.truncated && <span className="bt-tail-size">Last 8 KB of {formatBytes(tail.totalBytes)}</span>}
      </div>
      {text ? (
        <pre
          ref={preRef}
          className="bt-tail-text"
          onScroll={(e) => {
            const el = e.currentTarget
            follow.current = el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_PX
          }}
        >
          {text}
        </pre>
      ) : (
        <p className="bt-tail-empty">{live ? 'No output yet.' : 'No output.'}</p>
      )}
    </section>
  )
}
