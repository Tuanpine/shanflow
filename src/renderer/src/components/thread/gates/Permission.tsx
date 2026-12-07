// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThreadItem } from '../../../store'
import { FactDot } from '../../lib/FactDot'
import { ComputerApproval } from './ComputerApproval'
import { isComputerCard } from './computer-copy'
import { EngineApproval } from './EngineApproval'
import { noteDetail, noteFor } from './approval-copy'
import { DcRecord } from './DecisionCard'
import { PlanFork } from './PlanApproval'

type PermItem = Extract<ThreadItem, { role: 'permission' }>

function PermNote({ item }: { item: PermItem }) {
  const { request, status, decision } = item
  const label = noteFor(request, status, decision, item.cancelReason)
  const detail = noteDetail(request)
  const text = (
    <>
      {label}
      {detail && (
        <>
          <FactDot />
          <b>{detail}</b>
        </>
      )}
    </>
  )
  if (status !== 'denied')
    return (
      <DcRecord kind="shield" oneLine>
        {text}
      </DcRecord>
    )
  return (
    <DcRecord kind="denied" tone="denied" oneLine>
      {text}
    </DcRecord>
  )
}

export function Permission({ item }: { item: PermItem }) {
  const { request, status } = item
  if (request.kind === 'plan') return status === 'pending' ? <PlanFork request={request} /> : null
  if (status !== 'pending') return <PermNote item={item} />
  return isComputerCard(request) ? <ComputerApproval item={item} /> : <EngineApproval item={item} />
}
