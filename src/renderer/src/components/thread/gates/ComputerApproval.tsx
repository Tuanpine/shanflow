// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionDecision, PermissionRequest } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/engines'
import { useStore, type ThreadItem } from '../../../store'
import { useThreadEngine } from '../thread-engine'
import { trace } from '../../lib/trace'
import { keyTip } from './approval-copy'
import {
  APP_WARNING,
  COMPUTER_BUTTONS,
  PERMISSION_NAME,
  REOPEN_NOTE,
  computerTitle,
  enableLine,
  type ComputerKind
} from './computer-copy'
import { DcHead, DecisionCard } from './DecisionCard'
import { cardChoice, cardKeys } from './card-keys'
import { UnattendedLine } from './UnattendedLine'

const api = window.api
const log = trace('thread')

type PermItem = Extract<ThreadItem, { role: 'permission' }>

function WarningLine({ name, text }: { name: string; text: string }) {
  return (
    <div className="dc-note danger cu-warn">
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden="true">
        <path d="M8 1.6L1 14h14L8 1.6zM8 6.4v3.1M8 11.6v.1" />
      </svg>
      <span>
        <b>{name}</b> {text}
      </span>
    </div>
  )
}

function AccessBody({ request }: { request: PermissionRequest }) {
  const missing = request.computer?.missing ?? []
  return (
    <>
      <div className="dc-facts cu-links">
        {missing.map((p) => (
          <button key={p} type="button" className="dc-link" onClick={() => void api.openComputerPermission(p)}>
            Open {PERMISSION_NAME[p]} settings
          </button>
        ))}
      </div>
      {missing.includes('screen') && <div className="dc-note">{REOPEN_NOTE}</div>}
    </>
  )
}

function ComputerBody({ request, engine }: { request: PermissionRequest; engine: string }) {
  switch (request.approvalKind) {
    case 'computerApps':
      return (
        <>
          {(request.computer?.apps ?? []).map(
            (a) => a.warning && <WarningLine key={a.id} name={a.name} text={APP_WARNING[a.warning]} />
          )}
        </>
      )
    case 'computerAccess':
      return <AccessBody request={request} />
    default:
      return <div className="dc-note">{enableLine(engine)}</div>
  }
}

export function ComputerApproval({ item }: { item: PermItem }) {
  const answerStore = useStore((s) => s.answer)
  const engine = useThreadEngine()
  const { request } = item
  const answer = (decision: PermissionDecision): void => {
    log('permission-answer', { id: request.id, decision, kind: request.approvalKind })
    void answerStore(request.id, decision)
  }
  const buttons = COMPUTER_BUTTONS[request.approvalKind as ComputerKind]
  return (
    <DecisionCard className="perm computer" aria-label="Computer use" {...cardKeys()}>
      <DcHead kind="shield">{computerTitle(request)}</DcHead>
      <ComputerBody request={request} engine={ENGINE_NAME[engine]} />
      <UnattendedLine requestId={request.id} safe="Denied" />
      <div className="dc-acts perm-act">
        {buttons.map((b, i) => (
          <button
            key={b.decision}
            type="button"
            className={b.primary ? 'dc-btn primary' : 'dc-btn'}
            {...keyTip(i + 1, b.tip ?? b.label)}
            {...cardChoice(i + 1, b.safe ? 'safe' : undefined)}
            onClick={() => answer(b.decision)}
          >
            {b.label}
          </button>
        ))}
      </div>
    </DecisionCard>
  )
}
