// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useCallback, useEffect, useState } from 'react'
import type { AgentEngine, InstructionFileKey, MemoryInfo, Project } from '@shared/protocol'
import { trace } from '../lib/trace'
import { useShallow } from 'zustand/react/shallow'
import { useStore } from '../../store'
import { offeredExternal } from '../composer/engine-models'
import { EngLbl } from './engine-controls'
import { FactDot } from '../lib/FactDot'

const api = window.api
const log = trace('settings')

const fmtBytes = (n: number): string => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : `${n} B`)

const fmtEdited = (ms: number): string => {
  const days = Math.floor((Date.now() - ms) / 86_400_000)
  if (days < 1) return 'edited today'
  if (days < 7) return `edited ${days}d ago`
  return `edited ${new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
}

const FILES: Record<AgentEngine, { key: InstructionFileKey; scope: string; open: string }[]> = {
  claude: [
    { key: 'project', scope: 'this project', open: 'Open CLAUDE.md' },
    { key: 'global', scope: 'every project', open: 'Open global CLAUDE.md' }
  ],
  codex: [
    { key: 'codexProject', scope: 'this project', open: 'Open AGENTS.md' },
    { key: 'codexGlobal', scope: 'every project', open: 'Open global AGENTS.md' }
  ],
  antigravity: [
    { key: 'agyProject', scope: 'this project', open: 'Open GEMINI.md' },
    { key: 'codexProject', scope: 'this project', open: 'Open AGENTS.md' }
  ]
}

export function InstructionsPanel({ project }: { project: Project }) {
  const engines = useStore(useShallow(offeredExternal))
  const showEngines = engines.length > 0
  const [info, setInfo] = useState<MemoryInfo | null>(null)

  const read = useCallback((): (() => void) => {
    let cancelled = false
    api.getMemoryInfo(project.id).then((i) => {
      if (!cancelled) setInfo(i)
    })
    return () => {
      cancelled = true
    }
  }, [project.id])

  useEffect(read, [read])

  const open = (path: string): void => {
    log('openConfigFile', { projectId: project.id, path })
    void api.openConfigFile(project.id, path)
  }

  const create = (key: InstructionFileKey): void => {
    log('createInstructionFile', { projectId: project.id, key })
    api.createInstructionFile(project.id, key).then((path) => {
      open(path)
      read()
    })
  }

  const group = (engine: AgentEngine): React.JSX.Element => (
    <>
      {showEngines && <EngLbl engine={engine} />}
      {info &&
        FILES[engine].map(({ key, scope, open: title }) => {
          const f = info[key]
          if (!f) return null
          return (
            <div className="set-row cfg-row" key={key}>
              <div className="info">
                <b>{f.label}</b>
                <span>
                  {scope}
                  <FactDot />
                  {f.exists ? (
                    <>
                      {fmtBytes(f.bytes)}
                      <FactDot />
                      {fmtEdited(f.modifiedAt)}
                    </>
                  ) : (
                    'none yet'
                  )}
                </span>
              </div>
              <div className="ctl">
                {f.exists ? (
                  <button type="button" className="btn sm" data-tip={title} onClick={() => open(f.path)}>
                    Open ↗
                  </button>
                ) : (
                  <button type="button" className="btn sm" data-tip="Create and open" onClick={() => create(key)}>
                    Create ↗
                  </button>
                )}
              </div>
            </div>
          )
        })}
    </>
  )

  return (
    <>
      {group('claude')}
      {engines.map((e) => (
        <Fragment key={e}>{group(e)}</Fragment>
      ))}
    </>
  )
}
