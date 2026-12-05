// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'

const api = window.api

const list = (names: string[]): string =>
  names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`

export function McpMoveNotice({ projectId }: { projectId: string }) {
  const [names, setNames] = useState<string[]>([])

  useEffect(() => {
    api.mcpMoveNotice(projectId).then(setNames)
  }, [projectId])

  if (names.length === 0) return null
  const one = names.length === 1
  const dismiss = (): void => {
    setNames([])
    void api.dismissMcpMoveNotice(projectId)
  }
  return (
    <div className="mcp-notice" role="status">
      <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" stroke="currentColor">
        <path d="M2.5 5.5h9M9 2.5l3 3-3 3M13.5 10.5h-9M7 7.5l-3 3 3 3" />
      </svg>
      <div>
        <b>Your switches for this project moved into Claude Code</b>
        {list(names)} {one ? 'was' : 'were'} off here in <code>.mcp-overrides.json</code>. {one ? 'It’s' : 'They’re'} now
        off in Claude Code’s own list for this project, so terminal <code>claude</code> here keeps {one ? 'it' : 'them'} off
        too. ShanFlow doesn’t read that file any more; delete it when you like.
      </div>
      <button type="button" className="btn" onClick={dismiss}>
        Got it
      </button>
    </div>
  )
}
