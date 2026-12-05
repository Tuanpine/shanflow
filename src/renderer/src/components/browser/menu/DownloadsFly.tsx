// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserDownload } from '@shared/protocol'
import { useStore } from '../state/bound'
import { formatBytes } from '../../lib/FileChip'
import { Flyout } from './Flyout'
import { CloseGlyph, FileGlyph, FolderGlyph } from './menuIcons'
import { whenLabel } from './when'
import { Facts } from '../../lib/FactDot'

const NONE: BrowserDownload[] = []

export const showLabel = (): string => (window.api.platform === 'win32' ? 'Show in folder' : 'Show in Finder')

export function DownloadsFly({ sessionId }: { sessionId: string }): React.JSX.Element {
  const downloads = useStore((s) => s.browserDownloads[sessionId] ?? NONE)
  return (
    <Flyout label="Downloads" list>
      {downloads.length > 0 ? downloads.map((d) => <DownloadRow key={d.id} d={d} />) : <div className="none">None yet</div>}
    </Flyout>
  )
}

export function downloadMeta(d: BrowserDownload, now: number): string {
  const size = d.state === 'failed' ? 'Failed' : formatBytes(d.total || d.received)
  return [size, d.site, whenLabel(d.at, now)].filter(Boolean).join(' · ')
}

export function progressPct(d: BrowserDownload): number {
  return d.total > 0 ? Math.min(100, (d.received / d.total) * 100) : 0
}

function DownloadRow({ d }: { d: BrowserDownload }): React.JSX.Element {
  const cancel = useStore((s) => s.cancelBrowserDownload)
  const show = useStore((s) => s.showBrowserDownload)
  const arriving = d.state === 'progress'
  return (
    <div className="mi li">
      <span className="gi">
        <FileGlyph />
      </span>
      <span className="tx">
        <span className="a">{d.name}</span>
        {arriving ? (
          <span className="bar">
            <i style={{ width: `${progressPct(d)}%` }} />
          </span>
        ) : (
          <span className="b">
            <Facts text={downloadMeta(d, Date.now())} />
          </span>
        )}
      </span>
      {arriving && (
        <button className="act" data-tip="Cancel download" aria-label="Cancel download" onClick={() => cancel(d.id)}>
          <CloseGlyph />
        </button>
      )}
      {d.state === 'done' && (
        <button className="act" data-tip={`${showLabel()}\n${d.path}`} aria-label={showLabel()} onClick={() => show(d.id)}>
          <FolderGlyph />
        </button>
      )}
    </div>
  )
}
