// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TerminalOutputPart } from '@shared/protocol'
import { activateProps } from '../../lib/activate'
import { openInlineFromEvent } from '../../lib/openFile'
import { terminalDoc } from './inlineDoc'

export function SentTermRef({ part }: { part: TerminalOutputPart }) {
  const open = (e: { metaKey: boolean; ctrlKey: boolean }): void =>
    openInlineFromEvent(e, `${part.name}.log`, terminalDoc(part))
  return (
    <span
      className="tref"
      {...activateProps(open, 'button')}
      data-tip={part.excerpt ? 'Open sent output' : 'No output sent'}
    >
      <span className="g">&gt;_</span>
      <span className="nm">{part.name}</span>
    </span>
  )
}
