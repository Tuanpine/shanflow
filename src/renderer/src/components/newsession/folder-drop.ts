// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DragEvent } from 'react'
import { useStore } from '../../store'

export function onFolderDrop(e: DragEvent): void {
  const file = e.dataTransfer.files[0]
  if (e.defaultPrevented || !file) return
  e.preventDefault()
  void useStore.getState().addProjectAt(window.api.pathForFile(file))
}
