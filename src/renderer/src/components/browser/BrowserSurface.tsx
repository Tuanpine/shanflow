// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useCallback, useEffect } from 'react'
import type { BrowserPage } from '@shared/protocol'
import { browserShownId, useStore } from '../../store'
import { toolInWindow } from '../../store/tool-scope'
import { engineName } from './state/bound'
import { PlacementFrame } from '../lib/placement/PlacementFrame'
import type { PlacementMode } from '../lib/placement/mode'
import { EqBars } from '../agents/bgGlyphs'
import { pageTitle } from './address'
import { ListToggle } from './ListToggle'
import { PageColumn } from './PageColumn'
import { PageList } from './PageList'
import { PageView } from './PageView'

const NO_PAGES: BrowserPage[] = []
const MODES: PlacementMode[] = ['dock', 'full', 'window']

const fieldOwnsEscape = (): boolean => document.activeElement?.matches('.brw input') === true

export function BrowserSurface({ placement }: { placement: 'dock' | 'full' }): React.JSX.Element {
  const sessionId = useStore((s) => s.activeId)
  const full = placement === 'full'
  const { pages, page } = useShownPage(sessionId, full)
  const showPage = useStore((s) => s.showBrowserPage)
  const setFull = useStore((s) => s.setBrowserFull)
  const toWindow = useStore((s) => s.placeToolWindow)
  const close = useStore((s) => s.closeBrowser)
  const column = useColumn(sessionId, pages, page, full)
  const onPlacement = useCallback(
    (m: PlacementMode) => (m === 'window' ? void toWindow('browser') : setFull(m !== 'dock')),
    [setFull, toWindow]
  )
  const holder = useStore((s) => (sessionId && pages.some((p) => p.control === 'agent') ? engineName(s, sessionId) : null))
  const docked = !full && page !== null
  const heldAway = docked && pages.some((p) => p.control === 'agent' && p.id !== page?.id)
  const backLabel = <>pages{heldAway && <EqBars />}</>
  const back = docked && sessionId ? { backLabel, backTitle: 'Back to pages', onBack: () => showPage(sessionId, null) } : {}
  const away = useStore((s) => toolInWindow(s, 'browser'))
  const dismiss = useStore((s) => s.dismissTool)
  useEffect(() => {
    if (away) dismiss('browser')
  }, [away, dismiss])
  if (away) return <></>
  return (
    <PlacementFrame
      className={page ? 'brw brw-hole' : 'brw'}
      placement={placement}
      allowedModes={MODES}
      onPlacement={onPlacement}
      label="Browser"
      title={<HeadTitle page={page} full={full} column={'aside' in column} />}
      {...column}
      closeInDock
      onClose={close}
      ownsEscape={fieldOwnsEscape}
      closeTitle="Close Browser"
      {...(holder ? { waiting: { window: `${holder} is using this page. Take over first.` } } : {})}
      {...back}
    >
      {sessionId ? (
        <BrowserBody sessionId={sessionId} pages={pages} page={page} full={full} />
      ) : (
        <div className="pfacet-body">
          <div className="ov-empty">No active session.</div>
        </div>
      )}
    </PlacementFrame>
  )
}

function useColumn(sessionId: string | null, pages: BrowserPage[], page: BrowserPage | null, full: boolean): { aside?: React.JSX.Element } {
  const off = useStore((s) => s.browserListOff)
  if (!full || off || !sessionId) return {}
  return { aside: <PageColumn sessionId={sessionId} pages={pages} selected={page?.id ?? null} /> }
}

function HeadTitle({ page, full, column }: { page: BrowserPage | null; full: boolean; column: boolean }): React.JSX.Element {
  return (
    <>
      {full && !column && <ListToggle />}
      <span className="bw-title">{page ? pageTitle(page) : column ? 'New page' : 'Browser'}</span>
    </>
  )
}

function useShownPage(sessionId: string | null, full: boolean): { pages: BrowserPage[]; page: BrowserPage | null } {
  const pages = useStore((s) => (sessionId ? s.browserPages[sessionId] : undefined)) ?? NO_PAGES
  const id = useStore((s) => (sessionId ? browserShownId(s, sessionId, full) : null))
  return { pages, page: pages.find((p) => p.id === id) ?? null }
}

function BrowserBody({
  sessionId,
  pages,
  page,
  full
}: {
  sessionId: string
  pages: BrowserPage[]
  page: BrowserPage | null
  full: boolean
}): React.JSX.Element {
  return (
    <div className="bw-body">
      {!full && !page && <PageList sessionId={sessionId} pages={pages} selected={null} />}
      {(full || page) && <PageView page={page} sessionId={sessionId} />}
    </div>
  )
}
