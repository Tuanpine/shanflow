// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InAppPlacement } from '@shared/protocol'
import { useStore } from '../store'
import type { FilesFile } from '../store/types'
import { PlacementShell } from '../components/lib/placement/PlacementShell'
import { FilesMaster } from '../components/dock/FilesMaster'
import { escHeldElsewhere } from '../components/review/reviewEsc'
import { GlanceReader } from './GlanceReader'
import { FilesCompareReader } from './FilesCompare'
import { FILES_RUNGS, useFilesPlacement } from './filesPlacement'

export function FilesFileReader({
  placement,
  file,
  maximized,
  onToggleMaximize
}: {
  placement: InAppPlacement
  file: FilesFile
  maximized?: boolean
  onToggleMaximize?: () => void
}): React.JSX.Element {
  const closeFile = useStore((s) => s.closeFilesFile)
  const hideFiles = useStore((s) => s.hideFiles)
  const openFilesWindow = useStore((s) => s.openFilesWindow)
  const onPlacement = useFilesPlacement()
  if (file.compare)
    return (
      <FilesCompareReader
        placement={placement}
        path={file.path}
        branch={file.compare}
        maximized={maximized}
        onToggleMaximize={onToggleMaximize}
      />
    )
  return (
    <GlanceReader
      path={file.path}
      line={file.line}
      onOpenWindow={openFilesWindow}
      placement={placement}
      onPlacement={onPlacement}
      onBack={placement === 'full' ? undefined : closeFile}
      maximized={maximized}
      onToggleMaximize={onToggleMaximize}
      onClose={hideFiles}
    />
  )
}

export function FilesPane({ placement }: { placement: InAppPlacement }): React.JSX.Element {
  const file = useStore((s) => s.filesFile)
  return file ? <FilesFileReader placement={placement} file={file} /> : <FilesMaster placement={placement} />
}

export function FilesFloat(): React.JSX.Element {
  const hideFiles = useStore((s) => s.hideFiles)
  const onPlacement = useFilesPlacement()
  return (
    <PlacementShell
      placement="float"
      allowedModes={FILES_RUNGS}
      onPlacement={onPlacement}
      label="Files"
      title="Files"
      head={false}
      widthTool="files"
      overlayAbove={() => escHeldElsewhere(useStore.getState())}
      onClose={hideFiles}
      closeTitle="Close Files"
      className="files-float"
    >
      <FilesPane placement="float" />
    </PlacementShell>
  )
}
