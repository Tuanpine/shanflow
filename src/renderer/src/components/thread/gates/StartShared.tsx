// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { StartAnswer, StartProposal } from '@shared/protocol'
import { useStore, type ThreadItem } from '../../../store'
import { trace } from '../../lib/trace'
import { targetWord } from './start-setup'
import { useThreadSession } from '../thread-engine'

const log = trace('thread')

export type StartGateItem = Extract<ThreadItem, { role: 'startGate' }>

export function useStartAnswers(item: StartGateItem): { busy: boolean; send: (answers: StartAnswer[]) => void } {
  const answer = useStore((s) => s.answerStartSessions)
  const sessionId = useThreadSession()
  const [busy, setBusy] = useState(false)
  const send = (answers: StartAnswer[]): void => {
    if (busy || item.status !== 'pending' || !answers.length) return
    log('start-answer', { requestId: item.requestId, choices: answers.map((a) => `${a.index}:${a.choice}`).join(',') })
    setBusy(true)
    void answer(sessionId, item.requestId, answers).finally(() => setBusy(false))
  }
  return { busy, send }
}

export const reviewTitle = (p: StartProposal): string | undefined =>
  p.kind === 'review' ? targetWord(p.target) : undefined
