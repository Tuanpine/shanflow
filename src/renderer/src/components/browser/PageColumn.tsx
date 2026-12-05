// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BrowserPage } from '@shared/protocol'
import { ListToggle } from './ListToggle'
import { PageList } from './PageList'

export function PageColumn({ sessionId, pages, selected }: { sessionId: string; pages: BrowserPage[]; selected: string | null }): React.JSX.Element {
  return (
    <aside className="bw-col" aria-label="Browser pages">
      <div className="ladder-head dock">
        <ListToggle />
        <span className="nm">Browser</span>
      </div>
      <PageList sessionId={sessionId} pages={pages} selected={selected} />
    </aside>
  )
}
