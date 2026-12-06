// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { Project, ProjectVcs } from '@shared/protocol'
import { RemoveProjectSheet } from '../sidebar/RemoveProjectSheet'
import { useCopyFeedback } from '../lib/clipboard'
import { trace } from '../lib/trace'
import { useStore } from '../../store'
import { offeredExternal } from '../composer/engine-models'
import { EngLbl } from './engine-controls'
import { ClaudeStartRows, EngineStartRows } from './ProjectStartRows'
import { FactDot } from '../lib/FactDot'

const api = window.api

export function homeRelative(path: string, home: string): string {
  if (!home || !path.startsWith(home)) return path
  const rest = path.slice(home.length)
  return rest === '' ? '~' : /^[\\/]/.test(rest) ? `~${rest}` : path
}

const log = trace('settings')

function FolderRow({ project }: { project: Project }) {
  const [vcs, setVcs] = useState<ProjectVcs | null>(null)
  const { copied, copy } = useCopyFeedback(() => project.path)

  useEffect(() => {
    let cancelled = false
    setVcs(null)
    api.getProjectVcs(project.id).then((v) => {
      if (!cancelled) setVcs(v)
    })
    return () => {
      cancelled = true
    }
  }, [project.id])

  return (
    <div className="set-row">
      <div className="info">
        <span className="lbl-row">
          <b>Folder</b>
        </span>
        <span className="mono-sub one-line" data-tip={project.path}>
          <span className="front-clip">
            <bdi>{homeRelative(project.path, api.homeDir)}</bdi>
          </span>
          {vcs?.git && vcs.branch && (
            <span className="tail">
              <FactDot />
              git {vcs.branch}
            </span>
          )}
        </span>
      </div>
      <div className="ctl ctl-pair">
        <button type="button" className="btn sm" onClick={copy}>
          {copied ? 'Copied' : 'Copy path'}
        </button>
        <button type="button" className="btn sm" onClick={() => void api.showInFinder(project.path)}>
          Reveal ↗
        </button>
      </div>
    </div>
  )
}

function RemoveRow({ project }: { project: Project }) {
  const [asking, setAsking] = useState(false)
  return (
    <div className="set-row danger-row">
      <div className="info">
        <b>Remove from ShanFlow</b>
        <span>The folder stays on disk.</span>
      </div>
      <div className="ctl">
        <button
          type="button"
          className="btn danger"
          onClick={() => {
            log('removeProject-ask', { projectId: project.id })
            setAsking(true)
          }}
        >
          Remove…
        </button>
      </div>
      {asking && <RemoveProjectSheet project={project} onClose={() => setAsking(false)} />}
    </div>
  )
}

export function ProjectGeneralPanel({ project }: { project: Project }) {
  const engines = useStore(useShallow(offeredExternal))
  return (
    <>
      <FolderRow project={project} />
      {engines.length > 0 && <EngLbl engine="claude" />}
      <ClaudeStartRows project={project} />
      {engines.map((e) => (
        <Fragment key={e}>
          <EngLbl engine={e} />
          <EngineStartRows project={project} engine={e} />
        </Fragment>
      ))}
      <RemoveRow project={project} />
    </>
  )
}
