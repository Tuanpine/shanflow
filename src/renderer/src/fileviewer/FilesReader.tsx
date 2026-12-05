// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useFileReader } from './useFileReader'
import { useImageZoom } from './useImageZoom'
import { Breadcrumb, ReaderBody, ReaderFaces } from './ReaderParts'
import { PlacementSwitcher } from '../components/lib/placement/PlacementSwitcher'
import type { InWindowPlacement } from '../components/lib/placement/mode'

export type FilesMode = InWindowPlacement

export function FilesReader({
  path,
  onOpenWindow,
  mode,
  onMode,
  onBack,
  onMinimize
}: {
  path: string
  onOpenWindow: () => void
  mode: FilesMode
  onMode: (m: FilesMode) => void
  onBack: () => void
  onMinimize: () => void
}): React.JSX.Element {
  const reader = useFileReader(path)
  const image = useImageZoom(reader.bodyRef, path)

  return (
    <div className={mode === 'dock' ? 'glance-reader docked' : 'glance-reader'}>
      <div className="vtool">
        <button className="fv-back" onClick={onBack} data-tip="Back">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9.5 4 5.5 8l4 4" />
          </svg>
          <span className="bk-word">Files</span>
        </button>
        <Breadcrumb path={path} />
        <span className="spacer" />
        <ReaderFaces reader={reader} rule={mode !== 'dock'} />
        <PlacementSwitcher
          placement={mode}
          allowedModes={['popover', 'float', 'dock', 'full', 'window']}
          onPlacement={(m) => (m === 'window' ? onOpenWindow() : onMode(m))}
        />
        <button className="fv-min" onClick={onMinimize} data-tip="Minimize" aria-label="Minimize">
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M4 8h8" />
          </svg>
        </button>
      </div>
      <ReaderBody reader={reader} image={image} imageTools onOpenWindow={onOpenWindow} />
    </div>
  )
}
