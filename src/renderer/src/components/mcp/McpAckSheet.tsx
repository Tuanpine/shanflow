// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef } from 'react'
import { onEscape } from '../lib/overlay/escape'
import { useConfirmKeys } from '../lib/overlay/useConfirmKeys'

export function McpAckSheet({
  name,
  remember,
  onRemember,
  onCancel,
  onInstall
}: {
  name: string
  remember: boolean
  onRemember: (on: boolean) => void
  onCancel: () => void
  onInstall: () => void
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useConfirmKeys(ref, true)
  return (
    <div ref={ref} className="mcp-ack" role="alertdialog" aria-modal="true" aria-label={`Install ${name}?`} onKeyDown={onEscape(onCancel)}>
      <div className="mcp-ack-card">
        <div className="mcp-ack-icon">
          <svg fill="none" stroke="currentColor" strokeWidth="1.8" viewBox="0 0 24 24">
            <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h16.9a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" />
            <path d="M12 9v4M12 17h.01" />
          </svg>
        </div>
        <h2>Install {name}?</h2>
        <p>
          This is a <b>community</b> server. Installing downloads and runs third-party code on your machine with your
          permissions. Only continue if you trust the source.
        </p>
        <label className="mcp-ack-check">
          <input type="checkbox" checked={remember} onChange={(e) => onRemember(e.target.checked)} />
          Don’t ask again for community servers
        </label>
        <div className="mcp-ack-foot">
          <button type="button" className="btn" autoFocus onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={onInstall}>
            Install anyway
          </button>
        </div>
      </div>
    </div>
  )
}
