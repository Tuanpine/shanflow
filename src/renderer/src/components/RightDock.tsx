// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import { useStore, termDockShown, filesFullShown, panelOpen } from '../store'
import { PanelBody } from './dock/PanelBody'
import { SmartRunPopup } from './smartrun/SmartRunPopup'
import { NewSmartRunForm } from './smartrun/NewSmartRunForm'
import { TerminalSurface } from './dock/terminal/TerminalSurface'
import { FilesFullReader } from '../fileviewer/FilesFullReader'
import { FullSheet } from './dock/FullSheet'
import { FilesFloat } from '../fileviewer/FilesPane'
import { useReviewReader } from './review/useReviewReader'
import { useReviewExpand } from './review/useReviewExpand'
import { ChangesFloat } from './review/ChangesFloat'
import { useExpandStage, useFullSlide, type ExpandStage } from './dock/useExpandStage'
import { ToolRail } from './dock/ToolRail'
import { BrowserSurface } from './browser/BrowserSurface'
import { DetailsSurface } from './details/DetailsSurface'
import { TasksOverlay } from './agents/TasksOverlay'

function panelClass(termDocked: boolean): string {
  return `panel${termDocked ? ' term-docked' : ''}`
}

function resolveExpansion(
  rev: ExpandStage | null,
  files: ExpandStage | null
): { stage: ExpandStage | null; reviewOwns: boolean } {
  const revLive = rev != null && rev !== 'out'
  const filesLive = files != null && files !== 'out'
  const reviewOwns = revLive || (!filesLive && rev != null)
  return { stage: reviewOwns ? rev : files, reviewOwns }
}

function OverThread() {
  const activeId = useStore((s) => s.activeId)
  const reviewFloat = useStore((s) => s.reviewFloat)
  const termAt = useStore((s) => s.termAt)
  const browserFull = useStore((s) => s.browserFull)
  const detailsAt = useStore((s) => s.detailsAt)
  const tasksOver = useStore((s) => s.tasksAt !== null)
  const filesFloat = useStore((s) => s.filesAt === 'float')
  return (
    <>
      {reviewFloat && <ChangesFloat key={activeId} />}
      {filesFloat && <FilesFloat key={activeId} />}
      {termAt && <TerminalSurface placement={termAt} />}
      {browserFull && <BrowserSurface placement="full" />}
      {detailsAt && <DetailsSurface placement={detailsAt} />}
      {tasksOver && <TasksOverlay />}
    </>
  )
}

export function RightDock() {
  const dockCollapsed = useStore((s) => s.dockCollapsed)
  const activeId = useStore((s) => s.activeId)
  const termDocked = useStore(termDockShown)
  const tasksFacet = useStore((s) => s.panelFacet === 'tasks')
  const reviewDock = useReviewReader()
  const reviewDocked = !!reviewDock
  const revX = useReviewExpand()
  const reviewFloat = useStore((s) => s.reviewFloat)
  const filesFloat = useStore((s) => s.filesAt === 'float')
  const filesStage = useExpandStage(useStore(filesFullShown), useStore(panelOpen))
  const { stage: expandStage, reviewOwns } = resolveExpansion(revX.stage, filesStage)
  const revExpanded = reviewOwns && expandStage != null
  const filesExpanded = !reviewOwns && expandStage != null
  const sheetRef = useRef<HTMLDivElement>(null)
  useFullSlide(expandStage, sheetRef)
  const fullUp = expandStage != null && expandStage !== 'out'

  return (
    <div className="dock-right">
      {(!dockCollapsed || reviewDocked) && !fullUp && (
        <aside className={panelClass(termDocked)}>
          <PanelBody reviewDock={reviewDock} tasksFacet={tasksFacet} termDocked={termDocked} />
        </aside>
      )}

      {expandStage != null && (
        <FullSheet
          tool={reviewOwns ? 'changes' : 'files'}
          stage={expandStage}
          sheetRef={sheetRef}
          reader={reviewOwns ? revX.reader : <FilesFullReader key={activeId} />}
        />
      )}

      <SmartRunPopup />
      <NewSmartRunForm />

      <OverThread />

      {}
      <ToolRail
        reviewDocked={reviewDocked}
        changesOut={revExpanded || reviewFloat || reviewDocked}
        filesOut={filesExpanded || filesFloat}
      />
    </div>
  )
}
