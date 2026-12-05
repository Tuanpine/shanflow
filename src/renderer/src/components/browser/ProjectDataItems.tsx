// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { BrowserPage } from '@shared/protocol'
import { browserHost, useStore } from './state/bound'

export function ProjectDataItems({
  page,
  act
}: {
  page: BrowserPage
  act: (fn: () => void) => () => void
}): React.JSX.Element | null {
  const projectId = useStore((s) => s.sessions.find((x) => x.id === page.sessionId)?.projectId)
  const clearData = useStore((s) => s.clearBrowserData)
  const [armed, setArmed] = useState(false)
  if (!projectId) return null
  return (
    <>
      <button className="mi" role="menuitem" onClick={armed ? act(() => clearData(projectId)) : () => setArmed(true)}>
        {armed ? 'Click again to clear' : 'Clear browsing data…'}
      </button>
      <button
        className="mi"
        role="menuitem"
        onClick={act(() => browserHost().projectSettings(projectId))}
      >
        Browser settings
      </button>
    </>
  )
}
