// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useState } from 'react'
import type { BrowserHistoryEntry } from '@shared/protocol'
import { useStore } from '../state/bound'
import { addressText } from '../address'
import { Flyout } from './Flyout'
import { GlobeGlyph } from './menuIcons'
import { dayLabel, timeLabel } from './when'

export function HistoryFly({ pageId, close }: { pageId: string; close: () => void }): React.JSX.Element {
  return (
    <Flyout label="History" list>
      <HistoryList pageId={pageId} close={close} />
    </Flyout>
  )
}

function HistoryList({ pageId, close }: { pageId: string; close: () => void }): React.JSX.Element | null {
  const load = useStore((s) => s.loadBrowserHistory)
  const navigate = useStore((s) => s.navigateBrowser)
  const [rows, setRows] = useState<BrowserHistoryEntry[] | null>(null)
  useEffect(() => {
    let live = true
    void load(pageId).then((r) => live && setRows(r))
    return () => {
      live = false
    }
  }, [load, pageId])
  if (!rows) return null
  if (rows.length === 0) return <div className="none">None yet</div>
  const now = Date.now()
  return (
    <>
      {rows.map((row, i) => {
        const day = dayLabel(row.at, now)
        const address = addressText(row.url)
        const title = row.title || address
        return (
          <Fragment key={`${row.at}-${i}`}>
            {(i === 0 || dayLabel(rows[i - 1]!.at, now) !== day) && <div className="k">{day}</div>}
            <button
              className="mi li"
              role="menuitem"
              data-tip={`${title}\n${address}`}
              onClick={() => {
                close()
                navigate(pageId, { url: row.url })
              }}
            >
              <span className="gi">
                <GlobeGlyph />
              </span>
              <span className="tx">
                <span className="a">{title}</span>
                {address !== title && <span className="b">{address}</span>}
              </span>
              <span className="b at">{timeLabel(row.at)}</span>
            </button>
          </Fragment>
        )
      })}
    </>
  )
}
