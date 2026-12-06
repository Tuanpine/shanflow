// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { DangerKind, PermissionDecision, PermissionRequest } from '@shared/protocol'
import { langFromExt } from '@shared/file-lang'
import { Diff } from '../../diff/Diff'
import { PathRow } from '../actions/ActionBody'
import { Delta } from '../actions/StatusMarks'
import {
  NETWORK_ANY_HOST,
  NETWORK_NOT_GRANTED,
  STDIN_NOTE,
  commandText,
  confirmPhrase,
  cwdMeta,
  dangerText,
  grantsNetwork,
  keyTip
} from './approval-copy'
import { editDelta } from './edit-delta'
import { siteParts } from './site-copy'
import { cardChoice } from './card-keys'

const WELL_LINES = 12
const WELL_CHARS = 1200

function ClampedWell({ text }: { text: string }) {
  const [open, setOpen] = useState(false)
  const lines = text.split('\n')
  const head = lines.slice(0, WELL_LINES).join('\n').slice(0, WELL_CHARS)
  const long = head.length < text.length
  const showAll = lines.length > 1 ? `Show all ${lines.length} lines` : 'Show all'
  return (
    <div className="dc-well perm-cmd">
      {long && !open ? head : text}
      {long && (
        <button type="button" className="well-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Show less' : showAll}
        </button>
      )}
    </div>
  )
}

function CommandBody({ request }: { request: PermissionRequest }) {
  return (
    <>
      <ClampedWell text={commandText(request.detail)} />
      {request.cwd && <div className="dc-note perm-meta">{cwdMeta(request.cwd)}</div>}
      {request.stdin && <div className="dc-note perm-meta">{STDIN_NOTE}</div>}
    </>
  )
}

function NetworkBody({ request }: { request: PermissionRequest }) {
  const { network } = request
  return <div className="dc-well perm-cmd">{network ? `${network.protocol}://${network.host}` : request.detail}</div>
}

export function SiteWell({ url }: { url: string }) {
  const { site, page } = siteParts(url)
  return (
    <div className="dc-well site-well" data-tip={url}>
      <span className="s">{site}</span>
      {page && <span className="p">{page}</span>}
    </div>
  )
}

function DetailBody({ request }: { request: PermissionRequest }) {
  return <ClampedWell text={request.detail} />
}

function FileChangeBody({ request }: { request: PermissionRequest }) {
  return (
    <div className="perm-files">
      {(request.files ?? []).map((f) => (
        <div key={f.path} className="perm-file">
          <PathRow path={f.path} />
          {f.changeType === 'R' && <div className="dc-note perm-meta">{request.detail}</div>}
          {f.hunks.length > 0 && (
            <div className="act-box">
              <Diff hunks={f.hunks} lang={langFromExt(f.path)} signs />
            </div>
          )}
        </div>
      ))}
      {request.grantRoot && (
        <div className="dc-note perm-meta">Also asks to write anywhere under {request.grantRoot} for this session</div>
      )}
    </div>
  )
}

function AccessLine({ label, paths }: { label: string; paths: string[] | undefined }) {
  if (!paths?.length) return null
  return (
    <div className="dc-note perm-meta">
      <b>{label}:</b> {paths.join(', ')}
    </div>
  )
}

function PermissionsBody({ request }: { request: PermissionRequest }) {
  const access = request.access ?? {}
  const network = grantsNetwork(request) ? NETWORK_ANY_HOST : NETWORK_NOT_GRANTED
  return (
    <div className="perm-access">
      <AccessLine label="Read" paths={access.read} />
      <AccessLine label="Write" paths={access.write} />
      <AccessLine label="No access" paths={access.deny} />
      {access.network && <AccessLine label="Network" paths={[network]} />}
    </div>
  )
}

function McpBody({ request }: { request: PermissionRequest }) {
  return (
    <>
      <div className="dc-quote perm-msg">{request.detail}</div>
      {request.mcp?.params?.map((p) => (
        <div key={p.name} className="dc-note perm-meta perm-param" data-tip={p.value}>
          {p.name}: {p.value}
        </div>
      ))}
    </>
  )
}

export function ApprovalBody({ request }: { request: PermissionRequest }) {
  switch (request.approvalKind) {
    case 'network':
      return <NetworkBody request={request} />
    case 'fileChange':
      return <FileChangeBody request={request} />
    case 'permissions':
      return <PermissionsBody request={request} />
    case 'mcpTool':
      return <McpBody request={request} />
    case 'browserSite':
      return <SiteWell url={request.detail} />
    case 'browserUpload':
    case 'terminal':
      return <DetailBody request={request} />
    case 'browserScript':
      return <ClampedWell text={request.detail} />
    default:
      return <CommandBody request={request} />
  }
}

export function DangerLine({ danger }: { danger: DangerKind | undefined }) {
  if (danger === undefined) return null
  if (danger === 'egress') return <div className="dc-note">{dangerText(danger)}</div>
  return (
    <div className="dc-note danger">
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M8 1.6L1 14h14L8 1.6zM8 6.4v3.1M8 11.6v.1" />
      </svg>
      {dangerText(danger)}
    </div>
  )
}

export function DangerActs({ danger, onAnswer }: { danger: DangerKind; onAnswer: (d: PermissionDecision) => void }) {
  const [typed, setTyped] = useState('')
  const phrase = confirmPhrase(danger)
  const ask = `Type “${phrase}” to allow`
  return (
    <div className="dc-acts perm-act">
      <input
        className="dc-in"
        placeholder={ask}
        aria-label={`${ask} this command`}
        autoComplete="off"
        spellCheck={false}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
      />
      <button
        type="button"
        className="dc-btn"
        disabled={typed.trim() !== phrase}
        {...keyTip(1, 'Allow once')}
        {...cardChoice(1)}
        onClick={() => onAnswer('allow-once')}
      >
        Allow once
      </button>
      <button
        type="button"
        className="dc-btn default"
        {...keyTip(2, 'Deny')}
        {...cardChoice(2, 'safe')}
        onClick={() => onAnswer('deny')}
      >
        Deny
      </button>
    </div>
  )
}

export function PermAside({ request }: { request: PermissionRequest }) {
  const delta = editDelta(request)
  return (
    <>
      {delta && <Delta additions={delta.additions} deletions={delta.deletions} className="aside" />}
      {request.agentId && <span className="aside perm-subagent">Subagent</span>}
    </>
  )
}
