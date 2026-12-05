// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import type { UnpushedCommit } from '@shared/protocol'
import { useDismiss } from '../components/lib/overlay/useDismiss'
import { PushConfirm } from '../components/changes/PushConfirm'
import { PushFailure } from '../components/changes/push/PushFailure'
import type { PushFlow } from '../components/changes/push/usePushFlow'

export function PushControl({
  unpushed,
  unpushedCount,
  branch,
  reason,
  gh,
  pushOpen,
  setPushOpen,
  push
}: {
  unpushed: UnpushedCommit[]
  unpushedCount: number
  branch: string | null
  reason: string | null
  gh: boolean
  pushOpen: boolean
  setPushOpen: (open: boolean) => void
  push: PushFlow
}): React.JSX.Element {
  const disabled = reason != null || push.busy

  const wrapRef = useRef<HTMLDivElement>(null)
  useDismiss(pushOpen, wrapRef, () => setPushOpen(false))

  const doPush = (): void => {
    void push.push().finally(() => setPushOpen(false))
  }

  if (reason === 'No remote' && gh)
    return (
      <>
        <div className="push-wrap">
          <button className="cmt-btn" disabled={push.busy} data-tip="Create a GitHub repo and push" onClick={() => void push.push()}>
            Publish to GitHub…
          </button>
        </div>
        <PushFailure flow={push} />
      </>
    )

  return (
    <>
      <div className={`push-wrap${pushOpen ? ' open' : ''}`} ref={wrapRef}>
        <button
          className="cmt-btn"
          disabled={disabled}
          aria-disabled={disabled}
          aria-expanded={pushOpen}
          data-tip={reason ?? `Push to origin/${branch ?? 'HEAD'}`}
          onClick={() => setPushOpen(!pushOpen)}
        >
          Push{unpushedCount > 0 && <span className="ahead"> ↑{unpushedCount}</span>}
        </button>
        {pushOpen && (
          <PushConfirm
            className="push-confirm"
            branch={branch ?? 'HEAD'}
            commits={unpushed}
            busy={push.busy}
            disabled={disabled}
            pushTitle={reason ?? undefined}
            onPush={doPush}
            onCancel={() => setPushOpen(false)}
          />
        )}
      </div>
      {!pushOpen && <PushFailure flow={push} />}
    </>
  )
}
