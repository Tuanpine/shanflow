// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, type ReactNode, type RefObject } from 'react'
import { docZoom } from '../../fontScale'
import { FilesMaster } from './FilesMaster'
import { FILES_TREE } from '../../fileviewer/filesPlacement'
import { ChangesListPane } from '../review/ChangesListPane'
import { CHANGES_LIST } from '../review/placement'
import { DragEdge } from '../lib/placement/DragEdge'
import { listWidth, setToolWidth, type ListRange } from '../lib/placement/widths'
import type { ExpandStage } from './useExpandStage'

export type FullTool = 'changes' | 'files'

const LIST: Record<FullTool, { range: ListRange; label: string }> = {
  changes: { range: CHANGES_LIST, label: 'Resize the list' },
  files: { range: FILES_TREE, label: 'Resize the tree' }
}

export function FullSheet({
  tool,
  stage,
  sheetRef,
  reader
}: {
  tool: FullTool
  stage: ExpandStage
  sheetRef: RefObject<HTMLDivElement | null>
  reader: ReactNode
}): React.JSX.Element {
  const listRef = useRef<HTMLElement>(null)
  const { range, label } = LIST[tool]
  const on = stage === 'on' ? ' on' : ''
  return (
    <div ref={sheetRef} className="rev-x-sheet" style={{ '--full-list-w': listWidth(tool, range) } as React.CSSProperties}>
      <aside ref={listRef} className={`panel rev-x ${stage}`}>
        <DragEdge
          side="right"
          className="list-edge"
          label={label}
          min={() => range.min}
          max={() => range.max}
          width={() => listRef.current!.getBoundingClientRect().width / docZoom()}
          set={(px) => setToolWidth(tool, 'list', px)}
        />
        {tool === 'changes' ? <ChangesListPane placement="full" /> : <FilesMaster placement="full" />}
      </aside>
      <div className={`rev-x-reader${on}`}>{reader}</div>
    </div>
  )
}
