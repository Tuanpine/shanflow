// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import type { AgentEngine } from '@shared/protocol'
import { ENGINE_NAME } from '@shared/codex'
import { useStore } from '../../store'
import { claudeNeedsSetUp, claudeSignedOut } from '../../store/sign-in-state'
import { ENGINE_MARK } from '../icons'
import { codexOffered } from '../composer/engine-models'
import { planShort } from '../engines/pay-line'
import { claudePlanShort, codexStateWord, codexWarns, useClaudeAccount } from '../settings/EngineStatus'
import { openPlanBox } from './EngineUsageBox'
import { limitRows, planRows } from './limit-rows'
import { RailMenu, type MenuPos } from './RailMenu'
import { Facts } from '../lib/FactDot'

interface Profile {
  engine: AgentEngine
  email?: string | undefined
  plan?: string | undefined
  out?: string | undefined
  warn: boolean
}

function useProfiles(): Profile[] {
  useClaudeAccount(true)
  const claude = useStore((s) => s.account.claude)
  const signedOut = useStore(claudeSignedOut)
  const setUp = useStore(claudeNeedsSetUp)
  const codex = useStore((s) => s.engineAuth.codex)
  const offered = useStore(codexOffered)
  const state = codex?.state ?? 'unknown'
  const list: Profile[] = [
    {
      engine: 'claude',
      email: claude?.email,
      plan: claudePlanShort(claude),
      out: setUp ? 'Not installed' : signedOut ? 'Signed out' : undefined,
      warn: signedOut && !setUp,
    },
  ]
  if (offered)
    list.push({
      engine: 'codex',
      email: codex?.email,
      plan: planShort(codex),
      out: state === 'ready' || state === 'unknown' ? undefined : codexStateWord(state),
      warn: codexWarns(state),
    })
  return list
}

const pfClass = (p: Profile): string => `pf-c${p.out ? ' pf-out' : ''}${p.warn ? ' warn' : ''}`
const detail = (p: Profile): string | undefined => (p.out ? p.out.toLowerCase() : (p.email ?? p.plan))

function Face({ p }: { p: Profile }) {
  const Mark = ENGINE_MARK[p.engine]
  const ini = !p.out && p.email ? p.email[0]!.toUpperCase() : undefined
  return (
    <>
      {ini && <span className="ini">{ini}</span>}
      <span className={ini ? 'bd' : 'bd solo'}>
        <Mark aria-hidden="true" />
      </span>
    </>
  )
}

function useLineMeta(engine: AgentEngine): string | undefined {
  const plan = useStore((s) => s.planUsage)
  const limits = useStore((s) => s.engineLimits.codex)
  const now = Date.now()
  const row = (engine === 'claude' ? (plan ? planRows(plan, now) : []) : limitRows(limits, now))[0]
  return row && `${row.pct}%${row.reset === undefined ? '' : ` · ${row.reset}`}`
}

interface PopProps {
  p: Profile
  at: MenuPos
  inside: React.RefObject<HTMLElement | null>
  onClose: () => void
}

function ProfilePop({ p, at, inside, onClose }: PopProps) {
  const openSettings = useStore((s) => s.openSettings)
  const openSignIn = useStore((s) => s.openSignIn)
  const usage = useLineMeta(p.engine)
  const name = ENGINE_NAME[p.engine]
  const sub = p.out ?? (p.email ? [name, p.plan].filter(Boolean).join(' · ') : p.plan)
  return (
    <RailMenu pos={at} up onClose={onClose} className="pf-pop" alsoInside={[inside]}>
      <div className="pp-head" role="group" aria-label={`${name} account`}>
        <span className={pfClass(p)} aria-hidden="true">
          <Face p={p} />
        </span>
        <span className="t">
          <span className="who">{(!p.out && p.email) || name}</span>
          {sub && (
            <span className="sub">
              <Facts text={sub} />
            </span>
          )}
        </span>
      </div>
      {p.warn && p.engine === 'codex' && (
        <button
          onClick={() => {
            onClose()
            openSignIn('sidebar', { engine: 'codex' })
          }}
        >
          Sign in…
        </button>
      )}
      <div className="rail-div" />
      {!p.out && usage && (
        <button
          onClick={() => {
            onClose()
            openPlanBox(p.engine)
          }}
        >
          Usage
          <span className="rm-cur">
            <Facts text={usage} />
          </span>
        </button>
      )}
      <button
        onClick={() => {
          onClose()
          openSettings(p.engine)
        }}
      >
        {name} settings…
      </button>
    </RailMenu>
  )
}

export function Profiles() {
  const profiles = useProfiles()
  const [open, setOpen] = useState<{ engine: AgentEngine; at: MenuPos } | null>(null)
  const row = useRef<HTMLSpanElement>(null)
  const shown = open && profiles.find((p) => p.engine === open.engine)
  return (
    <span className="profiles" ref={row}>
      {profiles.map((p) => {
        const name = ENGINE_NAME[p.engine]
        const more = detail(p)
        return (
          <button
            key={p.engine}
            className={pfClass(p)}
            aria-haspopup="dialog"
            aria-expanded={open?.engine === p.engine}
            aria-label={`${name} account${more ? `, ${more}` : ''}`}
            data-tip={!p.out && p.email ? p.email : `${name}${more ? ` · ${more}` : ''}`}
            onClick={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setOpen(open?.engine === p.engine ? null : { engine: p.engine, at: { x: r.left - 4, y: r.top - 8 } })
            }}
          >
            <Face p={p} />
          </button>
        )
      })}
      {open && shown && <ProfilePop p={shown} at={open.at} inside={row} onClose={() => setOpen(null)} />}
    </span>
  )
}
