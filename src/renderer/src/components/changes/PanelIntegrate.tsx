// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import type { VcsState } from '@shared/protocol'
import { useDismiss } from '../lib/overlay/useDismiss'
import { ChevronDown } from '../icons'
import { PushConfirm } from './PushConfirm'

const hasPublish = (vcs: VcsState | null): boolean => !!vcs?.git && !vcs.remote && vcs.gh

function IntegrateRows({
  vcs,
  blocked,
  onPushRow,
  onPublish,
  onOpenPr
}: {
  vcs: VcsState | null
  blocked: boolean
  onPushRow: () => void
  onPublish: () => void
  onOpenPr: () => void
}): React.JSX.Element {
  const branch = vcs?.branch ?? 'HEAD'
  return (
    <div className="pi-menu" role="menu" aria-label="Integrate">
      {!!vcs?.remote && vcs.unpushed.length > 0 && (
        <button className="pi-row" role="menuitem" onClick={onPushRow}>
          <span className="pi-nm">Push</span>
          <span className="pi-egress">
            <b>{branch}</b> → <b>origin</b>
          </span>
        </button>
      )}
      {hasPublish(vcs) && (
        <button className="pi-row" role="menuitem" disabled={blocked} onClick={onPublish}>
          <span className="pi-nm">Publish to GitHub</span>
          <span className="pi-egress">
            <b>{branch}</b> → new repo
          </span>
        </button>
      )}
      {!!vcs?.remote && (
        <button className="pi-row" role="menuitem" onClick={onOpenPr}>
          <span className="pi-nm">Open a PR</span>
          <span className="pi-egress">
            from <b>{branch}</b>
          </span>
        </button>
      )}
    </div>
  )
}

export function PanelIntegrate({
  vcs,
  turnRunning,
  pushBusy,
  commitBlocked,
  onCommit,
  onOpenPr,
  onPush
}: {
  vcs: VcsState | null
  turnRunning: boolean
  pushBusy: boolean
  commitBlocked?: string | undefined
  onCommit: () => void
  onOpenPr: () => void
  onPush: () => void | Promise<void>
}): React.JSX.Element {
  const [pop, setPop] = useState<null | 'menu' | 'push'>(null)
  const ref = useRef<HTMLDivElement>(null)

  useDismiss(pop != null, ref, () => setPop(null))

  const branch = vcs?.branch ?? 'HEAD'
  const unpushed = vcs?.unpushed ?? []
  const hasCaret = !!vcs?.remote || hasPublish(vcs)
  const pushBlocked = turnRunning || pushBusy

  const doPush = async (): Promise<void> => {
    await onPush()
    setPop(null)
  }

  return (
    <div className={`panel-integrate${pop ? ' open' : ''}`} ref={ref}>
      <div className="pi-actions">
        <div className="int-split">
          <button
            className="btn int-btn"
            aria-disabled={!!commitBlocked}
            data-tip={commitBlocked}
            onClick={() => {
              if (commitBlocked) return
              setPop(null)
              onCommit()
            }}
          >
            Commit
          </button>
          {hasCaret && (
            <button
              className="btn int-caret"
              aria-haspopup="menu"
              aria-expanded={pop === 'menu'}
              data-tip="Integrate"
              aria-label="Integrate — push or open a pull request"
              onClick={() => setPop((p) => (p === 'menu' ? null : 'menu'))}
            >
              <ChevronDown />
            </button>
          )}
        </div>
      </div>

      {pop === 'menu' && (
        <IntegrateRows
          vcs={vcs}
          blocked={pushBlocked}
          onPushRow={() => setPop('push')}
          onPublish={() => {
            setPop(null)
            void onPush()
          }}
          onOpenPr={() => {
            setPop(null)
            onOpenPr()
          }}
        />
      )}

      {pop === 'push' && (
        <PushConfirm
          className="push-confirm pi-push"
          branch={branch}
          commits={unpushed}
          busy={pushBusy}
          disabled={pushBlocked}
          pushTitle={turnRunning ? 'Turn still running' : undefined}
          onPush={() => void doPush()}
          onCancel={() => setPop(null)}
        />
      )}
    </div>
  )
}
