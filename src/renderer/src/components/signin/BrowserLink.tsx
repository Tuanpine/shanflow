// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { useCopyFeedback } from '../lib/clipboard'

const LINK_POLL_MS = 1000

export function useTerminalLink(terminalId: string | null): string | null {
  const [link, setLink] = useState<{ id: string; url: string } | null>(null)
  useEffect(() => {
    if (terminalId === null) return
    const read = (): void => void window.api.signInTerminalLink(terminalId).then((url) => url && setLink({ id: terminalId, url }))
    const poll = setInterval(read, LINK_POLL_MS)
    return () => clearInterval(poll)
  }, [terminalId])
  return link !== null && link.id === terminalId ? link.url : null
}

export function BrowserLink({ link }: { link: string }): React.JSX.Element {
  const { copied, copy } = useCopyFeedback(() => link)
  return (
    <p className="si-small">
      Browser didn’t open?{' '}
      <a className="si-link" href={link} target="_blank" rel="noreferrer">
        Open the sign-in page ↗
      </a>
      {' · '}
      <button type="button" className="si-link" onClick={copy}>
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </p>
  )
}
