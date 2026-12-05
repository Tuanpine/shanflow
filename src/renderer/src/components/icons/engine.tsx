// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
// The Claude and Codex logos are Anthropic's and OpenAI's marks; withheld from the public source.
import type { SVGProps } from 'react'
import type { AgentEngine } from '@shared/protocol'

type P = SVGProps<SVGSVGElement>

const Placeholder = (p: P) => (
  <svg width="1em" height="1em" viewBox="0 0 16 16" {...p}>
    <circle cx="8" cy="8" r="6" fill="currentColor" />
  </svg>
)

export const ClaudeMark = Placeholder
export const CodexMark = Placeholder

export const ENGINE_MARK: Record<AgentEngine, (p: P) => React.JSX.Element> = {
  claude: ClaudeMark,
  codex: CodexMark
}
