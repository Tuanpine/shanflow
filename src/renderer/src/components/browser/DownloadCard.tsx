// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import { useStore } from './state/bound'
import { formatBytes } from '../lib/FileChip'
import { progressPct, showLabel } from './menu/DownloadsFly'
import { CloseGlyph, DownloadGlyph } from './menu/menuIcons'
import { Facts } from '../lib/FactDot'

export function DownloadCard({ page }: { page: BrowserPage }): React.JSX.Element | null {
  const d = useStore((s) => s.browserDownloads[page.sessionId]?.find((x) => x.pageId === page.id))
  const dismissed = useStore((s) => !!d && s.browserDlDismissed[d.id] === true)
  const dismiss = useStore((s) => s.dismissBrowserDownload)
  const show = useStore((s) => s.showBrowserDownload)
  if (!d || dismissed) return null
  const where = d.state === 'progress' ? 'Downloading…' : d.state === 'failed' ? 'Failed' : `In Downloads · ${formatBytes(d.received)}`
  return (
    <div className={`bw-dl${d.state === 'progress' ? '' : ' done'}`} role="status">
      <span className="gi">
        <DownloadGlyph />
      </span>
      <span className="tx">
        <span className="nm" data-tip={d.name}>
          {d.name}
        </span>
        <span className="wh">
          <Facts text={where} />
        </span>
        {d.state === 'progress' && (
          <span className="bar">
            <i style={{ width: `${progressPct(d)}%` }} />
          </span>
        )}
      </span>
      {d.state === 'done' && (
        <button className="bw-ctl-btn show" data-tip={d.path} onClick={() => show(d.id)}>
          {showLabel()}
        </button>
      )}
      <button className="ico-btn" data-tip="Dismiss" aria-label="Dismiss" onClick={() => dismiss(d.id)}>
        <CloseGlyph />
      </button>
    </div>
  )
}
