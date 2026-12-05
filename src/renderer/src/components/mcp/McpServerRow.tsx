// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState, type ReactNode } from 'react'
import type { AgentEngine, McpConfigScope, McpRoster, McpServerView } from '@shared/protocol'
import { useStore } from '../../store'
import { PluginSource } from '../plugins/PluginSource'
import { Edit, Trash } from '../icons'
import { Facts } from '../lib/FactDot'
import { CONNECTORS, READ_ONLY, SIGN_IN } from './mcp-list-copy'
import { McpRowNotes } from './McpRowNotes'
import { McpRemoveSheet } from './McpRemoveSheet'
import { isOn, isRemote, pluginOf, readOnlyRow, rowFace, runsText, rowPlugin, signsInHere, undecidedRow } from './McpServerState'
import type { McpRosterState, RowLocal } from './useMcpRoster'

interface RowProps {
  row: McpServerView
  l: RowLocal
  read: McpRoster
  roster: McpRosterState
  onEdit: (row: McpServerView) => void
}

type ActionProps = RowProps & { remove: ReactNode }

function FromPlugin({ row, engine }: { row: McpServerView; engine: AgentEngine }) {
  const openPlugins = useStore((s) => s.openPlugins)
  const plugin = rowPlugin(row)
  return (
    <div className="mcp-src">
      <span>{plugin ? <PluginSource engine={engine} focus={plugin} onOpen={openPlugins} /> : 'From the plugin that set it'}</span>
    </div>
  )
}

function Src({ row, read }: Pick<RowProps, 'row' | 'read'>) {
  if (row.source === 'plugin') return <FromPlugin row={row} engine={read.engine} />

  const kind = read.capabilities.connectorKind
  const owner = row.source === 'connector' && kind ? CONNECTORS[kind].owner : READ_ONLY[row.source]
  if (owner) return <div className="mcp-src">{owner}</div>
  const runs = runsText(row)
  if (!runs) return null
  const lead = undecidedRow(row) ? (isRemote(row) ? 'Connects to' : 'Runs') : null
  return (
    <div className="mcp-src">
      <span>
        {lead && <span className="k">{lead}</span>}
        <code data-tip={runs}>{runs}</code>
      </span>
      {isRemote(row) && (
        <span className="mcp-egress-dot" data-tip="Remote transport">
          leaves your machine
        </span>
      )}
    </div>
  )
}

function IconBtn({ label, onClick, danger, children }: { label: string; onClick: () => void; danger?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      className={`mcp-icon-btn${danger ? ' danger' : ''}`}
      data-tip={label}
      aria-label={label}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function DecideActions({ row, roster, remove }: Pick<ActionProps, 'row' | 'roster' | 'remove'>) {
  return (
    <>
      <button type="button" className="btn" aria-label={`Approve ${row.name}`} onClick={() => roster.decide(row, true)}>
        Approve
      </button>
      {row.state === 'pending-approval' && (
        <button type="button" className="btn" aria-label={`Reject ${row.name}`} onClick={() => roster.decide(row, false)}>
          Reject
        </button>
      )}
      {remove}
    </>
  )
}

function OwnActions({ row, l, read, roster, onEdit, remove }: ActionProps) {
  const on = isOn(row, l)
  const signIn = on && (l.state ?? row.state) === 'needs-auth' && signsInHere(row, read.capabilities.connectorKind) && !l.terminal
  const test = on && !signIn && read.capabilities.testConnection && row.transport !== 'connector'
  const reach = read.capabilities.disableTiers.includes('project') ? 'for you in this project' : 'in every project'
  return (
    <>
      {signIn && (
        <button type="button" className="btn" data-tip="Opens browser" onClick={() => roster.signIn(row)}>
          {SIGN_IN[read.engine]}
        </button>
      )}
      {test && (
        <button
          type="button"
          className="btn"
          aria-label={`Test connection to ${row.name}`}
          disabled={l.testing}
          onClick={() => roster.test(row)}
        >
          Test connection
        </button>
      )}
      {row.toggleable && (
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label={`${row.name} ${on ? 'on' : 'off'} ${reach}`}
          className={`setting-toggle${on ? ' on' : ''}`}
          onClick={() => roster.toggle(row, !on)}
        >
          <i />
        </button>
      )}
      {row.editable && (
        <IconBtn label={`Edit ${row.name}`} onClick={() => onEdit(row)}>
          <Edit />
        </IconBtn>
      )}
      {remove}
    </>
  )
}

function Actions(props: RowProps & { onRemove: () => void }) {
  const { row, l, read, roster, onRemove } = props
  if (l.removed) return null
  if (l.signing)
    return (
      <button type="button" className="btn" onClick={() => roster.cancelSignIn(row)}>
        Cancel
      </button>
    )
  if (readOnlyRow(row, read.capabilities.connectorKind)) return null
  const remove = row.editable && (
    <IconBtn label={`Remove ${row.name}`} danger onClick={onRemove}>
      <Trash />
    </IconBtn>
  )
  return undecidedRow(row) ? <DecideActions row={row} roster={roster} remove={remove} /> : <OwnActions {...props} remove={remove} />
}

export function McpServerRow({ row, l, read, roster, onEdit, focused }: RowProps & { focused: boolean }) {
  const [confirming, setConfirming] = useState(false)
  const face = rowFace(row, l, read.freshness)
  const dim = face.mark === 'off' || face.mark === 'rej' || !!l.removed
  return (
    <li className={`mcp-row${dim ? ' dim' : ''}${focused ? ' focused' : ''}`} data-name={row.name}>
      <span className={`mcp-mk ${face.mark}`} data-tip={face.text} />
      <div className="mcp-l1">
        <span className="mcp-nm">{pluginOf(row).name}</span>
        {row.transport !== 'connector' && <span className="mcp-tp">{row.transport}</span>}
        <span className={`mcp-st${face.bad ? ' bad' : ''}`}>
          <Facts text={face.text} />
        </span>
      </div>
      <div className="mcp-acts">
        <Actions row={row} l={l} read={read} roster={roster} onEdit={onEdit} onRemove={() => setConfirming(true)} />
      </div>
      <Src row={row} read={read} />
      <McpRowNotes row={row} l={l} read={read} roster={roster} />
      {confirming && !l.removed && (
        <McpRemoveSheet
          name={row.name}
          scope={row.source as McpConfigScope}
          onRemove={() => roster.remove(row)}
          onClose={() => setConfirming(false)}
        />
      )}
    </li>
  )
}
