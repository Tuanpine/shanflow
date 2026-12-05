// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { BgTasksSurface } from '../agents/BgTasksSurface'
import { TerminalSurface } from './terminal/TerminalSurface'
import { FacetPanel } from './FacetPanel'
import { FilesPane } from '../../fileviewer/FilesPane'
import { BrowserSurface } from '../browser/BrowserSurface'
import { DetailsSurface } from '../details/DetailsSurface'
import { AsidesDock } from '../AsidesView'
import type { ReviewReaderVm } from '../review/useReviewReader'
import { ToolEdge } from '../lib/placement/ToolEdge'
import { dockTool } from '../../dockTool'

const dockPane = (): HTMLElement | null => document.querySelector('.dock-right > .panel')

function DockEdge(): React.JSX.Element {
  const tool = useStore(dockTool)
  return <ToolEdge className="panel-resizer" tool={tool} slot="dock" pane={dockPane} />
}

export function PanelBody({
  reviewDock,
  tasksFacet,
  termDocked
}: {
  reviewDock: ReviewReaderVm | null
  tasksFacet: boolean
  termDocked: boolean
}): React.JSX.Element {
  const panelFacet = useStore((s) => s.panelFacet)
  const content =
    reviewDock != null ? (
      reviewDock.reader
    ) : tasksFacet ? (
      <BgTasksSurface />
    ) : panelFacet === 'files' ? (
      <FilesPane placement="dock" />
    ) : panelFacet === 'browser' ? (
      <BrowserSurface placement="dock" />
    ) : panelFacet === 'details' ? (
      <DetailsSurface placement="dock" />
    ) : panelFacet === 'asides' ? (
      <AsidesDock />
    ) : panelFacet === 'terminal' ? (
      <TerminalSurface placement="dock" />
    ) : (
      <FacetPanel />
    )
  return (
    <>
      <DockEdge />
      {content}
    </>
  )
}
