// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import type { AgentEngine, FailureKind } from '@shared/protocol'
import { useStore, type ThreadItem, type ThreadNotice } from '../../store'
import { signInCardKind } from '../../store/sign-in-state'
import { OVERLOAD_TITLE } from '../engines/engine-copy'
import { Warn, ChevronRight } from '../icons'
import { useThreadEngine, useThreadSession } from './thread-engine'
import { PlanLimitNotice } from './PlanLimitNotice'
import { BillingCard, SignInCard } from './SignInCard'
import { EngineFailureCard, ModelSwitchCard } from './FailureCards'

function ContextNotice({ title, detail }: { title: string; detail?: string | undefined }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="ctx-notice">
      <button className="ctx-head" onClick={() => setOpen((o) => !o)}>
        <Warn />
        <span>{title}</span>
        {detail && <ChevronRight className={`ctx-chev${open ? ' open' : ''}`} />}
      </button>
      {open && detail && <div className="ctx-body">{detail}</div>}
    </div>
  )
}

function InterruptNotice() {
  const sessionId = useThreadSession()
  const [arriving] = useState(() => !!useStore.getState().freshStop[sessionId])
  useEffect(() => {
    if (!arriving) return
    useStore.setState((s) => {
      const { [sessionId]: _, ...freshStop } = s.freshStop
      return { freshStop }
    })
  }, [arriving, sessionId])
  return (
    <div className={`turn-outcome${arriving ? ' arriving' : ''}`}>
      <svg className="halt" viewBox="0 0 10 10" aria-hidden="true">
        <rect x=".5" y=".5" width="9" height="9" rx="1.2" />
      </svg>
      <span className="to-word">Stopped</span>
    </div>
  )
}

interface NoticeHead {
  title: string
  detail?: string
}

const ERROR_TITLE_MAX = 120

const SKIP_DETAIL =
  'compacting now would re-write the whole context cold (there is no warm cache to read). Send your next prompt first, then compact.'

export function splitErrorLine(message: string): NoticeHead {
  const body = message.replace(/^API Error:\s*/, '').trim()
  if (body.length <= ERROR_TITLE_MAX) return { title: body }
  const end = body.search(/[.!?](?:\s|$)/)
  const head = end > 0 ? body.slice(0, end + 1) : body
  return { title: head.length > ERROR_TITLE_MAX ? head.slice(0, ERROR_TITLE_MAX) : head, detail: body }
}

function failureHead(failure: FailureKind, message: string, engine: AgentEngine): NoticeHead {
  switch (failure) {
    case 'overload':
      return { title: OVERLOAD_TITLE[engine], detail: message }
    case 'context':
      return engine === 'claude'
        ? { title: 'Context window was full' }
        : { title: 'Context window was full', detail: message }
    case 'auth':
    case 'billing':
    case 'refusal':
    case 'model':
    case 'engine':
    case 'other':
      return splitErrorLine(message)
  }
}

function AuthNotice({ id, message, engine }: { id: string; message: string; engine: AgentEngine }) {
  const kind = useStore((s) => signInCardKind(engine, message, s))
  return kind ? <SignInCard id={id} kind={kind} message={message} /> : <ContextNotice {...splitErrorLine(message)} />
}

export function NoticeRow({ id, notice }: { id: string; notice: ThreadNotice }) {
  const engine = useThreadEngine()
  switch (notice.kind) {
    case 'stopped':
      return <InterruptNotice />
    case 'failed': {
      if (notice.failure === 'auth') return <AuthNotice id={id} message={notice.message} engine={engine} />
      if (notice.failure === 'billing') return <BillingCard id={id} message={notice.message} />
      if (notice.failure === 'refusal' || notice.failure === 'model')
        return <ModelSwitchCard id={id} failure={notice.failure} message={notice.message} />
      if (notice.failure === 'engine') return <EngineFailureCard id={id} message={notice.message} />
      const row = <ContextNotice {...failureHead(notice.failure, notice.message, engine)} />
      return notice.planLimit ? <PlanLimitNotice id={id}>{row}</PlanLimitNotice> : row
    }
    case 'send-failed':
      return <ContextNotice {...splitErrorLine(notice.message)} />
    case 'compact-failed':
      return <ContextNotice title="Compaction failed" detail={notice.error} />
    case 'compact-skipped':
      return <ContextNotice title="Compaction skipped" detail={SKIP_DETAIL} />
  }
}

export const isCompaction = (it: ThreadItem): boolean => it.role === 'assistant' && it.compact !== undefined

export const isNoticeItem = (it: ThreadItem): boolean => it.role === 'notice' || isCompaction(it)
