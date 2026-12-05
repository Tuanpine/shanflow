// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import type { BrowserPage, ToolPush } from '@shared/protocol'
import { pageTitle } from '../../components/browser/address'
import { BrowserHost } from '../../components/browser/BrowserHost'
import { ListToggle } from '../../components/browser/ListToggle'
import { PageColumn } from '../../components/browser/PageColumn'
import { PageView } from '../../components/browser/PageView'
import { newPageIn } from '../../components/browser/newPage'
import { engineName } from '../../components/browser/state/bound'
import { browserShownId } from '../../components/browser/state/shown'
import { pressed } from '../toolKeys'
import { useToolPush } from '../toolPush'
import { ToolWindowFrame } from '../ToolWindowFrame'
import { applyPush, handOff, handOffNow, hydrate, useWindowBrowser as useStore } from './windowBrowser'

const NO_PAGES: BrowserPage[] = []
const ACCEL = window.api.platform === 'darwin' ? 'metaKey' : 'ctrlKey'

export function BrowserWindowView({ sessionId }: { sessionId: string }): React.JSX.Element {
  const pages = useStore((s) => s.browserPages[sessionId]) ?? NO_PAGES
  const id = useStore((s) => browserShownId(s, sessionId, true))
  const listOff = useStore((s) => s.browserListOff)
  const engine = useStore((s) => engineName(s, sessionId))
  const page = pages.find((p) => p.id === id) ?? null
  useWindowSession(sessionId)
  useEffect(() => {
    document.title = page ? `${pageTitle(page)} — Browser` : 'Browser'
  }, [page])
  const reason = pages.some((p) => p.control === 'agent') ? `${engine} is using this page` : undefined
  return (
    <>
      <ToolWindowFrame
        tool="browser"
        scope={{ kind: 'session', sessionId }}
        title={<span className="bw-title">{page ? pageTitle(page) : listOff ? 'Browser' : 'New page'}</span>}
        offered={['dock', 'full']}
        waiting={reason ? { dock: reason, full: reason } : undefined}
        beforeBack={() => handOff(sessionId)}
        {...(listOff ? { lead: <ListToggle /> } : { aside: <PageColumn sessionId={sessionId} pages={pages} selected={page?.id ?? null} /> })}
      >
        <div className={page ? 'brw brw-hole' : 'brw'}>
          <div className="bw-body">
            <PageView page={page} sessionId={sessionId} />
          </div>
        </div>
      </ToolWindowFrame>
      <BrowserHost />
    </>
  )
}

function useWindowSession(sessionId: string): void {
  useEffect(() => {
    void hydrate(sessionId)
    const away = (): void => handOffNow(sessionId)
    window.addEventListener('pagehide', away)
    return () => {
      window.removeEventListener('pagehide', away)
      void handOff(sessionId)
    }
  }, [sessionId])
  useToolPush((push: ToolPush) => {
    if (push.tool === 'browser' && push.kind !== 'bound') applyPush(sessionId, push, (code) => runKey(sessionId, code))
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const step = pressed('browserBack', e) ? 'BracketLeft' : pressed('browserForward', e) ? 'BracketRight' : null
      if (step) {
        e.preventDefault()
        return runKey(sessionId, step)
      }
      if (!e[ACCEL] || e.altKey || !CHROME_KEYS.has(e.code)) return
      e.preventDefault()
      runKey(sessionId, e.code)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [sessionId])
}

const CHROME_KEYS = new Set(['KeyF', 'KeyL', 'KeyT'])

function runKey(sessionId: string, code: string): void {
  const s = useStore.getState()
  const shown = browserShownId(s, sessionId, true)
  if (code === 'KeyL') return s.selectAddress(sessionId)
  if (code === 'KeyT') return newPageIn(s, sessionId)
  if (code === 'KeyW') return window.close()
  if (!shown) return
  if (code === 'KeyF') return s.openBrowserFind(shown)
  if (code === 'KeyR') return s.navigateBrowser(shown, 'reload')
  if (code === 'BracketLeft') return s.navigateBrowser(shown, 'back')
  if (code === 'BracketRight') s.navigateBrowser(shown, 'forward')
}
