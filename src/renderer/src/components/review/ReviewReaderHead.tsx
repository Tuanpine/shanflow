// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, type MutableRefObject } from 'react'
import { SurfaceHead } from '../lib/placement/SurfaceHead'
import type { PlacementMode } from '../lib/placement/mode'
import { FileActs, FileIdent } from '../../review/reader/ReaderBar'
import { REVIEW_RUNGS, type ReaderPlacement } from './placement'
import { fileSteps } from '../../review/reader/fileSteps'
import type { ReviewVM } from './reviewVm'
import { MaximizeButton } from '../lib/placement/MaximizeButton'
import { useHistoryOn } from './HistoryReaderPane'
import { UnlistedIdent } from './findings/FindingAlone'

export function useFileHead(rx: ReviewVM): {
  title: React.ReactNode
  fileActs: React.ReactNode
  openRef: MutableRefObject<(() => void) | null>
} {
  const openRef = useRef<(() => void) | null>(null)
  const historyOn = useHistoryOn()
  const past = rx.tmOn || historyOn
  const f = past ? undefined : rx.selected
  const unlisted = past ? null : rx.unlisted
  if (unlisted) {
    const line = rx.findings?.items.find((x) => x.id === rx.findings?.curId)?.line ?? 1
    return {
      title: <UnlistedIdent path={unlisted} />,
      fileActs: <FileActs onOpen={rx.openFile ? () => rx.openFile!(unlisted, line) : undefined} />,
      openRef
    }
  }
  if (!f) return { title: rx.tmOn ? 'History' : 'Changes', fileActs: null, openRef }
  return {
    title: <FileIdent file={f} />,
    fileActs: (
      <FileActs
        onOpen={rx.openFile && f.changeType !== 'D' ? () => openRef.current?.() : undefined}
        files={fileSteps(rx.files, f, rx.selectFile).step}
      />
    ),
    openRef
  }
}

export function ReviewReaderHead({
  host,
  title,
  maximized,
  onToggleMaximize,
  placement,
  onPlacement,
  onBack,
  onClose,
  closeTitle,
  fileActs
}: {
  host: 'dock' | 'full'
  title: React.ReactNode
  fileActs?: React.ReactNode
  maximized?: boolean
  onToggleMaximize?: () => void
  placement: ReaderPlacement
  onPlacement: (m: PlacementMode) => void
  onBack?: (() => void) | undefined
  onClose: () => void
  closeTitle: string
}): React.JSX.Element {
  const maximize = host === 'full' && <MaximizeButton maximized={!!maximized} onToggle={onToggleMaximize} />
  return (
    <SurfaceHead
      dock={host === 'dock'}
      title={<span className="rev-head-title">{title}</span>}
      {...(onBack ? { back: { label: 'Changes', title: 'Back to list', onClick: onBack } } : {})}
      meta={fileActs ? <span className="rev-head-acts">{fileActs}</span> : undefined}
      actions={maximize || undefined}
      placement={placement}
      allowedModes={REVIEW_RUNGS}
      onPlacement={onPlacement}
      switcherLabel="Changes placement"
      onClose={onClose}
      closeTitle={closeTitle}
    />
  )
}
