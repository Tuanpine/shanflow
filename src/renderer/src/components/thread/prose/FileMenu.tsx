// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { useStore } from '../../../store'
import { resolveActive } from '../../../store/slices/glance'
import { RailMenu } from '../../sidebar/RailMenu'
import { revealLabel, type FileMenuProps } from './useFileMenu'
import { Copy, Eye, FileDoc, Search } from '../../icons'
import { copyText } from '../../lib/clipboard'
import { trace } from '../../lib/trace'

const log = trace('thread')

export function FileMenu({
  path,
  line,
  pos,
  onClose,
  children,
  copies
}: FileMenuProps & { children?: ReactNode; copies?: ReactNode }) {
  const act = (name: string, fn: () => void) => () => {
    log('filemenu', { action: name })
    onClose()
    fn()
  }
  const abs = (): string => resolveActive(useStore.getState(), path)
  return (
    <RailMenu pos={pos} onClose={onClose}>
      <button onClick={act('open', () => useStore.getState().openFile(path, line))}>
        <FileDoc /> Open File
      </button>
      <button onClick={act('quick-view', () => useStore.getState().glanceFile(path, line))}>
        <Eye /> Open in Quick View
      </button>
      <button onClick={act('reveal', () => void window.api.showInFinder(abs()))}>
        <Search /> {revealLabel()}
      </button>
      {children}
      <div className="rail-div" />
      <button onClick={act('copy-path', () => void copyText(abs()))}>
        <Copy /> Copy Path
      </button>
      {copies}
    </RailMenu>
  )
}
