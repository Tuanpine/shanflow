// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { ActionKind } from '@shared/protocol'
import { REPORT_CODE_REVIEW_TOOL, TERMINAL_TOOL_PREFIX } from '@shared/tool-kind'
import { isBrowserTool, isChromeTool } from '../browser/browserRow'
export function Fork() {
  return (
    <svg
      width="1em"
      height="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 24 24"
    >
      <circle cx="7.5" cy="5.25" r="2.25" />
      <circle cx="7.5" cy="18.75" r="2.25" />
      <circle cx="16.5" cy="5.25" r="2.25" />
      <path d="M7.5 7.5v8.25" />
      <path d="M16.5 7.5v3a4.5 4.5 0 0 1-4.5 4.5H7.5" />
    </svg>
  )
}

export function SkillGlyph({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8 1.7l6.3 6.3-6.3 6.3L1.7 8z" />
    </svg>
  )
}

export function ShieldOff({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M8.4 2.7h7.2L21.3 8.4v7.2L15.6 21.3H8.4L2.7 15.6V8.4z" />
      <path d="M12 8v5" />
      <path d="M12 17h.01" />
    </svg>
  )
}

const MCP_PLUG = (
  <>
    <path d="M6 2v4M10 2v4M4.5 6h7v3a3.5 3.5 0 0 1-7 0z" />
    <path d="M8 12.5V15" />
  </>
)

const CODE_REVIEW = (
  <>
    <path d="M2.5 3.5h7M2.5 7h4.5M2.5 10.5h3" />
    <circle cx="10.5" cy="10" r="2.7" />
    <path d="M12.4 11.9 14 13.5" />
  </>
)

export function CodeReviewGlyph({ className = 'ic' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
      {CODE_REVIEW}
    </svg>
  )
}

const TOOL_GLYPH_BY_NAME: Record<string, ReactNode> = {
  [REPORT_CODE_REVIEW_TOOL]: CODE_REVIEW,
  RefreshMcpTools: MCP_PLUG,
  ListMcpResourcesTool: MCP_PLUG,
  ReadMcpResourceTool: MCP_PLUG,
  ReadMcpResourceDirTool: MCP_PLUG,
  ReportFindings: <path d="M3 3h10M3 8h10M3 13h6" />,
  ToolSearch: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </>
  ),
  ScheduleWakeup: (
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M8 4.5V8l2.5 1.5" />
    </>
  ),
  CronCreate: (
    <>
      <path d="M2.5 8a5.5 5.5 0 0 1 9.4-3.9M13.5 8a5.5 5.5 0 0 1-9.4 3.9" />
      <path d="M12 2v2.6h-2.6M4 14v-2.6h2.6" />
    </>
  ),
  CronDelete: (
    <>
      <path d="M2.5 8a5.5 5.5 0 0 1 9.4-3.9M13.5 8a5.5 5.5 0 0 1-9.4 3.9" />
      <path d="M12 2v2.6h-2.6M4 14v-2.6h2.6" />
    </>
  ),
  CronList: (
    <>
      <path d="M2.5 8a5.5 5.5 0 0 1 9.4-3.9M13.5 8a5.5 5.5 0 0 1-9.4 3.9" />
      <path d="M12 2v2.6h-2.6M4 14v-2.6h2.6" />
    </>
  ),
  TaskCreate: (
    <>
      <rect x="2.5" y="3" width="11" height="10" rx="1.5" />
      <path d="M5 6.5h6M5 9h4" />
    </>
  ),
  TaskUpdate: (
    <>
      <rect x="2.5" y="3" width="11" height="10" rx="1.5" />
      <path d="M5 6.5h6M5 9h4" />
    </>
  ),
  TaskGet: (
    <>
      <rect x="2.5" y="3" width="11" height="10" rx="1.5" />
      <path d="M5 6.5h6M5 9h4" />
    </>
  ),
  TaskList: (
    <>
      <rect x="2.5" y="3" width="11" height="10" rx="1.5" />
      <path d="M5 6.5h6M5 9h4" />
    </>
  ),
  Workflow: (
    <>
      <circle cx="4" cy="8" r="1.6" />
      <circle cx="12" cy="4.3" r="1.6" />
      <circle cx="12" cy="11.7" r="1.6" />
      <path d="M5.6 8 10.4 4.9M5.6 8 10.4 11.1" />
    </>
  ),
  TaskStop: <rect x="4" y="4" width="8" height="8" rx="1" />,
  KillBash: <rect x="4" y="4" width="8" height="8" rx="1" />,
  KillShell: <rect x="4" y="4" width="8" height="8" rx="1" />
}

const TOOL_GLYPH: Partial<Record<ActionKind, ReactNode>> = {
  task: (
    <>
      <circle cx="8" cy="5" r="2.5" />
      <path d="M3 13.5c.7-2.5 2.6-4 5-4s4.3 1.5 5 4" />
    </>
  ),
  read: (
    <>
      <path d="M3 2h7l3 3v9H3V2z" />
      <path d="M10 2v3h3" />
    </>
  ),
  write: (
    <>
      <path d="M3 2h7l3 3v9H3V2z" />
      <path d="M10 2v3h3" />
      <path d="M6.5 9.5h3M8 8v3" />
    </>
  ),
  edit: <path d="M11.5 2.5l2 2L5 13H3v-2l8.5-8.5z" />,
  bash: <path d="M3 4l4 4-4 4M8 12h5" />,
  search: (
    <>
      <circle cx="7" cy="7" r="4.5" />
      <path d="M10.5 10.5L14 14" />
    </>
  ),
  web: (
    <>
      <circle cx="8" cy="8" r="6.5" />
      <path d="M1.5 8h13M8 1.5c1.9 1.8 2.9 4 2.9 6.5S9.9 12.7 8 14.5C6.1 12.7 5.1 10.5 5.1 8S6.1 3.3 8 1.5z" />
    </>
  ),
  other: (
    <>
      <rect x="2.5" y="2.5" width="11" height="11" rx="2.5" />
      <path d="M5.5 8h5" />
    </>
  )
}

function glyphByName(tool: string): ReactNode | undefined {
  const own = TOOL_GLYPH_BY_NAME[tool]
  if (own) return own
  if (isBrowserTool(tool) || isChromeTool(tool)) return TOOL_GLYPH.web
  return tool.startsWith('mcp__') && !tool.startsWith(TERMINAL_TOOL_PREFIX) ? MCP_PLUG : undefined
}

export function ToolMark({ kind, tool }: { kind: ActionKind; tool?: string | undefined }) {
  const byName = tool ? glyphByName(tool) : undefined
  if (!byName && kind === 'skill') return <SkillGlyph className="act-tool" />
  const paths = byName ?? TOOL_GLYPH[kind]
  if (!paths) return null
  const isAgent = kind === 'task' && !byName
  return (
    <svg
      className={`act-tool${isAgent ? ' agent' : ''}`}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.4}
      aria-hidden="true"
    >
      {paths}
    </svg>
  )
}

export function SentPlane() {
  return (
    <svg className="act-tool sent" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} aria-hidden="true">
      <path d="M2 8l12-5-3.5 11L7.5 10 2 8z" />
      <path d="M7.5 10L14 3" />
    </svg>
  )
}

export function ExpandArrows() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.5 2.5h4v4M13.5 2.5L9 7M6.5 13.5h-4v-4M2.5 13.5L7 9" />
    </svg>
  )
}

function Glyph16({ className, children }: { className?: string | undefined; children: ReactNode }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export function NestDown() {
  return (
    <Glyph16 className="nest-ic">
      <path d="M4 2.5v5.5a2 2 0 0 0 2 2h7.5" />
      <path d="M10.5 7l3 3-3 3" />
    </Glyph16>
  )
}

export function NestUp() {
  return (
    <Glyph16 className="nest-ic">
      <path d="M12 13.5V8a2 2 0 0 0-2-2H2.5" />
      <path d="M5.5 3l-3 3 3 3" />
    </Glyph16>
  )
}

export function ScheduleClock({ className = 'sched-ck' }: { className?: string | undefined }) {
  return (
    <Glyph16 className={className}>
      <circle cx="8" cy="8" r="6" />
      <path d="M8 4.8V8l2.1 1.3" />
    </Glyph16>
  )
}

export function Eye({ className }: { className?: string | undefined }) {
  return (
    <Glyph16 className={className}>
      <path d="M1.6 8C3 5 5.3 3.4 8 3.4S13 5 14.4 8C13 11 10.7 12.6 8 12.6S3 11 1.6 8Z" />
      <circle cx="8" cy="8" r="2.1" />
    </Glyph16>
  )
}

export function SmallChevron() {
  return (
    <svg className="chev" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 4l3 3 3-3" />
    </svg>
  )
}
