// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { dropSteerRow } from '../steer-state'
import { prefersReducedMotion } from '../helpers'
import { returnToComposer, userPrompt } from '../composer-return'
import type { StoreGet, StoreSet } from './kit'
import { trace } from '../../components/lib/trace'

const api = window.api
const log = trace('store')

const STEER_RETURN_MS = 320

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms))

export interface SteerActions {
  sendSteersNow(sessionId: string): Promise<void>
  takeBackSteer(sessionId: string, clientMsgId: string): Promise<boolean>
}

export function steerActions(set: StoreSet, get: StoreGet): SteerActions {
  return {
    sendSteersNow: async (sessionId) => {
      log('sendSteersNow', { sid: sessionId })
      await api.sendSteersNow(sessionId)
    },
    takeBackSteer: (sessionId, clientMsgId) => takeBackSteer(set, get, sessionId, clientMsgId)
  }
}

async function takeBackSteer(set: StoreSet, get: StoreGet, sid: string, clientMsgId: string): Promise<boolean> {
  const payload = get().steerPayloads[sid]?.[clientMsgId]
  const row = get().threads[sid]?.find((it) => it.role === 'user' && it.id === clientMsgId)
  const [{ outcome }] = await Promise.all([
    api.retractSteer(sid, clientMsgId),
    wait(prefersReducedMotion() ? 0 : STEER_RETURN_MS)
  ])
  log('takeBackSteer', { sid, clientMsgId, outcome })
  if (outcome !== 'dropped') return false
  if (row?.role === 'user' && row.from) {
    set((s) => dropSteerRow(s, sid, clientMsgId))
    return true
  }
  const shown = row?.role === 'user' ? userPrompt(row) : { text: payload?.text ?? '' }
  returnToComposer(get, sid, { ...shown, doc: payload?.doc ?? shown.doc, pageNotes: payload?.pageNotes })
  set((s) => dropSteerRow(s, sid, clientMsgId))
  return true
}
