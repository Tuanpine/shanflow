// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ElicitationAnswer } from '@shared/protocol'
import type { Slice } from './kit'
import type { ThreadItem } from '../thread-types'
import { answerCard } from '../answer-card'
import { trace } from '../../components/lib/trace'

const api = window.api
const log = trace('thread')

export interface ElicitationSlice {
  answerElicitation(requestId: string, answer: ElicitationAnswer): Promise<void>
}

type Item = Extract<ThreadItem, { role: 'elicitation' }>

export const createElicitationSlice: Slice<ElicitationSlice> = (set) => ({
  answerElicitation: async (requestId, answer) => {
    log('answer-elicitation', { requestId, action: answer.action })
    const answers = answer.action === 'accept' && answer.content ? Object.keys(answer.content).length : undefined
    await answerCard(
      set,
      (it): it is Item =>
        it.role === 'elicitation' && it.elicitation.requestId === requestId && it.status === 'pending',
      (it) => ({ ...it, status: answer.action, settledAt: Date.now(), answers }),
      () => api.answerElicitation(requestId, answer)
    )
  }
})
