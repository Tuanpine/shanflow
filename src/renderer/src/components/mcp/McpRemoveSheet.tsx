// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { McpConfigScope } from '@shared/protocol'
import { useStore } from '../../store'
import { ConfirmSheet } from '../sidebar/FamilySheets'
import { FactDot } from '../lib/FactDot'
import { selectMcpProject } from './mcp-project'

function Reach({ scope }: { scope: McpConfigScope }) {
  const name = useStore((s) => selectMcpProject(s)?.name)
  if (scope === 'user')
    return (
      <>
        From all your projects
        <FactDot />
        and terminal <code>claude</code>
      </>
    )
  if (scope === 'local')
    return (
      <>
        From <b>{name}</b>
        <FactDot />
        and terminal <code>claude</code> there
      </>
    )
  return (
    <>
      From <b>{name}</b>’s <code>.mcp.json</code>
      <FactDot />
      for everyone with the repo
    </>
  )
}

export function McpRemoveSheet({
  name,
  scope,
  onRemove,
  onClose
}: {
  name: string
  scope: McpConfigScope
  onRemove: () => void
  onClose: () => void
}) {
  return (
    <ConfirmSheet
      label={`Remove ${name}`}
      className="mcp-rm-sheet"
      head={`Remove “${name}”?`}
      body={<Reach scope={scope} />}
      danger={{ label: 'Remove', title: 'Open sessions keep it', run: onRemove }}
      onClose={onClose}
    />
  )
}
