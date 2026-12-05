// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import { engineName, useStore } from './state/bound'
import { addressParts } from './address'
import { useLastServed, useRunningPages } from './useRunningPages'

const NO_PAGES: BrowserPage[] = []

export function PageStates({ page, sessionId }: { page: BrowserPage | null; sessionId: string }): React.JSX.Element | null {
  const shows = page?.shows ?? { kind: 'new' as const }
  if (shows.kind === 'page') return null
  if (shows.kind === 'new') return <NewPage page={page} sessionId={sessionId} />
  if (shows.kind === 'unreachable' && page) return <Unreachable page={page} url={shows.url} />
  return (
    <Say title="This address can’t open here">
      <p>The Browser opens web pages and files in this project.</p>
    </Say>
  )
}

function NewPage({ page, sessionId }: { page: BrowserPage | null; sessionId: string }): React.JSX.Element {
  const engine = useStore((s) => engineName(s, sessionId))
  const pages = useStore((s) => s.browserPages[sessionId]) ?? NO_PAGES
  const running = useRunningPages(sessionId, pages)
  const navigate = useStore((s) => s.navigateBrowser)
  const newPage = useStore((s) => s.newBrowserPage)
  const open = (url: string): void => {
    if (page) navigate(page.id, { url })
    else void newPage(sessionId, url)
  }
  return (
    <Say title="Open a page">
      <p>
        Your dev servers and the files in this project open here. {engine} can open them too, then click, type and read
        them while you watch.
      </p>
      {running.length > 0 && (
        <div className="be-runs">
          <span className="k">Running in this project</span>
          {running.map((r) => (
            <button key={r.origin} className="be-run" onClick={() => open(r.url)}>
              <span className="h">{r.host}</span>
              <span className="by">{r.runName}</span>
            </button>
          ))}
        </div>
      )}
    </Say>
  )
}

function Unreachable({ page, url }: { page: BrowserPage; url: string }): React.JSX.Element {
  const navigate = useStore((s) => s.navigateBrowser)
  const runSmartRun = useStore((s) => s.runSmartRun)
  const run = useLastServed(page.sessionId, url)
  return (
    <Say title={`Nothing is answering at ${addressParts(url).host}`}>
      {run && (
        <p>
          It was last served by the smart run <b>{run.name}</b>.
        </p>
      )}
      <div className="acts">
        {run && run.status !== 'running' && (
          <button className="btn primary" onClick={() => runSmartRun(run.id)}>
            Run {run.name}
          </button>
        )}
        <button className="btn" onClick={() => navigate(page.id, 'reload')}>
          Try again
        </button>
      </div>
    </Say>
  )
}

function Say({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="bw-say" role="status">
      <div className="col">
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}
