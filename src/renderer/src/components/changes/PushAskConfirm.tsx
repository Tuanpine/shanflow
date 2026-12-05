// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef } from 'react'
import { useDismiss } from '../lib/overlay/useDismiss'
import { PushConfirm } from './PushConfirm'
import { dropPushAsk, usePushAsk } from './pushAsk'
import './integrate.css'

export function PushAskConfirm({
  sessionId,
  turnRunning,
  busy,
  onPush
}: {
  sessionId: string | null
  turnRunning: boolean
  busy: boolean
  onPush: () => Promise<void>
}): React.JSX.Element | null {
  const ask = usePushAsk()
  const ref = useRef<HTMLDivElement>(null)
  const open = ask != null && ask.sessionId === sessionId
  useDismiss(open, ref, dropPushAsk)
  useEffect(() => dropPushAsk, [sessionId])
  if (!open) return null
  return (
    <div className="pi-ask" ref={ref}>
      <PushConfirm
        className="push-confirm pi-push"
        branch={ask.branch}
        commits={ask.commits}
        busy={busy}
        disabled={turnRunning || busy}
        pushTitle={turnRunning ? 'Turn still running' : undefined}
        onPush={() => void onPush().catch(() => {}).finally(dropPushAsk)}
        onCancel={dropPushAsk}
      />
    </div>
  )
}
