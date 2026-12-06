// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PermissionDecision } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/engines'
import { useStore, type ThreadItem } from '../../../store'
import { sessionEngineOf } from '../../../store/context-window'
import { trace } from '../../lib/trace'
import { ApprovalBody, DangerActs, DangerLine, PermAside } from './approval-bodies'
import { approvalTitle, dangerToConfirm, keyTip } from './approval-copy'
import { allowChoices, lineText, type ScopeItem } from './allow-choices'
import { AllowSplit } from './AllowSplit'
import { DcHead, DecisionCard } from './DecisionCard'
import { cardChoice, cardKeys } from './card-keys'
import { UnattendedLine } from './UnattendedLine'

const log = trace('thread')

type PermItem = Extract<ThreadItem, { role: 'permission' }>

export function EngineApproval({ item }: { item: PermItem }) {
  const answerStore = useStore((s) => s.answer)
  const sessionId = useStore((s) => s.activeId)
  const engine = useStore((s) => sessionEngineOf(s, s.activeId))
  const setSessionOption = useStore((s) => s.setSessionOption)
  const { request } = item
  const answer = (decision: PermissionDecision): void => {
    log('permission-answer', { id: request.id, decision, kind: request.approvalKind })
    void answerStore(request.id, decision)
  }
  const split = (s: ScopeItem) => ({
    key: s.decision,
    label: s.label,
    line: s.line,
    apart: s.apart,
    pick: () => {
      if (s.mode && sessionId) setSessionOption(sessionId, { permissionMode: s.mode })
      answer(s.decision)
    }
  })
  const choices = allowChoices(request)

  const danger = dangerToConfirm(request)
  const why = request.reason ?? request.escalationReason
  return (
    <DecisionCard className="perm" tone={danger ? 'danger' : undefined} aria-label="Permission request" {...cardKeys()}>
      <DcHead
        kind="shield"
        after={
          <>
            {request.approvalKind === 'browserScript' && <span className="sub">{request.summary}</span>}
            <PermAside request={request} />
          </>
        }
      >
        {approvalTitle(request, ENGINE_NAME[engine])}
      </DcHead>
      {why && <div className="dc-note perm-why">{why}</div>}
      <ApprovalBody request={request} />
      <DangerLine danger={request.danger} />
      <UnattendedLine requestId={request.id} safe="Denied" />
      {danger ? (
        <DangerActs danger={danger} onAnswer={answer} />
      ) : (
        <div className="dc-acts perm-act">
          <AllowSplit
            primary={split(choices.primary)}
            items={choices.items.map(split)}
            primaryAttrs={{ ...keyTip(1, lineText(choices.primary.line)), ...cardChoice(1) }}
          />
          <button
            type="button"
            className="dc-btn"
            {...keyTip(2, 'Deny')}
            {...cardChoice(2, 'safe')}
            onClick={() => answer('deny')}
          >
            Deny
          </button>
        </div>
      )}
    </DecisionCard>
  )
}
