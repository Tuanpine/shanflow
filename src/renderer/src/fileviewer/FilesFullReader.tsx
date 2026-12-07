// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useStore, filesFullShown } from '../store'
import { escHeldElsewhere } from '../components/review/reviewEsc'
import { isComposing } from '../components/lib/keyboard'
import { trace } from '../components/lib/trace'
import { SurfaceHead } from '../components/lib/placement/SurfaceHead'
import { FilesFileReader } from './FilesPane'
import { FilesPick } from './FilesPick'
import { FILES_RUNGS, useFilesPlacement } from './filesPlacement'

const log = trace('fileviewer')

export function FilesFullReader(): React.JSX.Element {
  const file = useStore((s) => s.filesFile)
  const inFull = useStore(filesFullShown)
  const last = useRef(file)
  useEffect(() => {
    if (file) last.current = file
  })
  const shown = file ?? (inFull ? null : last.current)
  const hideFiles = useStore((s) => s.hideFiles)
  const onPlacement = useFilesPlacement()
  const [maximized, setMaximized] = useState(false)
  useEffect(() => setMaximized(false), [shown?.path])
  useFullEscape(maximized ? () => setMaximized(false) : null)
  if (shown)
    return (
      <FilesFileReader placement="full" file={shown} maximized={maximized} onToggleMaximize={() => setMaximized((m) => !m)} />
    )
  return (
    <>
      <SurfaceHead
        title={null}
        placement="full"
        allowedModes={FILES_RUNGS}
        onPlacement={onPlacement}
        switcherLabel="Files placement"
        onClose={hideFiles}
        closeTitle="Close Files"
      />
      <FilesPick />
    </>
  )
}

function useFullEscape(restore: (() => void) | null): void {
  const restoreRef = useRef(restore)
  restoreRef.current = restore
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || isComposing(e)) return
      const s = useStore.getState()
      if (!filesFullShown(s) || escHeldElsewhere(s)) return
      const a = document.activeElement
      if (a && a !== document.body && !a.closest('.rev-x-sheet')) return
      e.preventDefault()
      if (restoreRef.current) return restoreRef.current()
      log('files.toDock', { via: 'esc' })
      s.placeFiles('dock')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])
}
