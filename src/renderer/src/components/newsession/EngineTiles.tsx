// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState, type KeyboardEvent, type SVGProps } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { AgentEngine, ClaudeAccount, EngineAuth } from '@shared/protocol'
import { useStore } from '../../store'
import { engineToAdd, tileEngines, type EngineAdd } from '../../store/engine-ready'
import { Check, ClaudeMark, CodexMark } from '../icons'
import { newViewEngine } from '../composer/engine-models'
import { payLong, payShort } from '../engines/pay-line'
import { claudePlanShort, useClaudeAccount } from '../settings/EngineStatus'
import { trace } from '../lib/trace'
import './engine-tiles.css'

const log = trace('app')

interface Tile {
  engine: AgentEngine
  name: string
  title: string
  Mark: (p: SVGProps<SVGSVGElement>) => React.JSX.Element
}

const TILES: Tile[] = [
  { engine: 'claude', name: 'Claude', title: 'Claude Code', Mark: ClaudeMark },
  { engine: 'codex', name: 'Codex', title: 'Codex', Mark: CodexMark }
]

const STEP: Partial<Record<string, number>> = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }

function PayLine({ tile, auth, claude }: { tile: Tile; auth: EngineAuth | undefined; claude: ClaudeAccount | undefined }) {
  const pay = tile.engine === 'codex' ? payShort(auth) : claudePlanShort(claude)
  return pay ? <span className="pay">{pay}</span> : null
}

const tileTitle = (tile: Tile, auth: EngineAuth | undefined): string => {
  const long = tile.engine === 'codex' ? payLong(auth) : undefined
  return long ? `${tile.title}\n${long}` : tile.title
}

const NAME: Record<AgentEngine, string> = { claude: 'Claude', codex: 'Codex' }

function AddEngine({ add, onAdd }: { add: EngineAdd; onAdd: (engine: AgentEngine) => void }) {
  const label = `${add.need === 'add' ? 'Add' : 'Sign in to'} ${NAME[add.engine]}`
  return (
    <button
      type="button"
      className="eng-add"
      aria-label={label}
      data-tip={label}
      onClick={() => onAdd(add.engine)}
    >
      <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" aria-hidden="true">
        <path d="M8 3v10M3 8h10" />
      </svg>
    </button>
  )
}

export function EngineTiles() {
  const ready = useStore(useShallow(tileEngines))
  const add = useStore(useShallow(engineToAdd))
  const engine = useStore(newViewEngine)
  const codexAuth = useStore((s) => s.engineAuth.codex)
  const claude = useStore((s) => s.account.claude)
  useClaudeAccount(true)
  const setNewSessionEngine = useStore((s) => s.setNewSessionEngine)
  const openSignIn = useStore((s) => s.openSignIn)
  const [adding, setAdding] = useState<AgentEngine | null>(null)
  useEffect(() => {
    if (!adding || !ready.includes(adding)) return
    setNewSessionEngine(adding)
    setAdding(null)
  }, [adding, ready, setNewSessionEngine])
  const tiles = useRef<(HTMLButtonElement | null)[]>([])
  const shown = TILES.filter((t) => ready.includes(t.engine))

  const pick = (next: AgentEngine): void => {
    if (next === engine) return
    log('engine', { value: next })
    setNewSessionEngine(next)
  }
  const onKey = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = STEP[e.key]
    if (!step) return
    e.preventDefault()
    const at = shown.findIndex((t) => t.engine === engine)
    const next = (at + step + shown.length) % shown.length
    pick(shown[next]!.engine)
    tiles.current[next]?.focus()
  }
  const onAdd = (next: AgentEngine): void => {
    log('engine-add', { engine: next })
    setAdding(next)
    openSignIn('new-session', { engine: next })
  }

  if (shown.length < 2 && !add) return null
  return (
    <div className="eng-strip">
      <div
        className="eng-tiles"
        role="radiogroup"
        aria-label="Engine — who runs this session"
        onKeyDown={onKey}
      >
        {shown.map((t, i) => {
          const on = t.engine === engine
          return (
            <button
              key={t.engine}
              ref={(el) => {
                tiles.current[i] = el
              }}
              type="button"
              className="eng"
              role="radio"
              aria-checked={on}
              tabIndex={on ? 0 : -1}
              data-tip={tileTitle(t, codexAuth)}
              onClick={() => pick(t.engine)}
            >
              <Check className="ck" aria-hidden="true" />
              <t.Mark className="em" aria-hidden="true" />
              <span className="en">{t.name}</span>
              <PayLine tile={t} auth={codexAuth} claude={claude} />
            </button>
          )
        })}
      </div>
      {add && <AddEngine add={add} onAdd={onAdd} />}
    </div>
  )
}
