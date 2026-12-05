// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useShallow } from 'zustand/react/shallow'
import type { ProjectWorktree, WorktreeFacts } from '@shared/protocol'
import { useStore } from '../../store'
import { sessionStatus } from '../../store/session-status'
import { atRest } from '../lib/burn'
import { effectiveStatus } from '../lib/presence'
import { ConfirmSheet, factsLine, type Fact } from '../sidebar/FamilySheets'
import { trace } from '../lib/trace'
import './worktree.css'

const log = trace('sidebar')

const BranchMark = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <circle cx="4.5" cy="3.75" r="1.75" />
    <circle cx="4.5" cy="12.25" r="1.75" />
    <circle cx="11.5" cy="3.75" r="1.75" />
    <path d="M4.5 5.5v5m1.75 1.75H8.5a3 3 0 0 0 3-3V5.5" strokeLinecap="round" />
  </svg>
)

export function wtFacts(f: WorktreeFacts): Fact[] {
  const facts: Fact[] = []
  if (f.uncommittedFiles) facts.push([f.uncommittedFiles, 'uncommitted'])
  if (f.untrackedFiles) facts.push([f.untrackedFiles, 'untracked'])
  if (f.branchOnlyCommits) facts.push([f.branchOnlyCommits, `commit${f.branchOnlyCommits === 1 ? '' : 's'} only here`])
  return facts
}

export function sessionFacts(sessions: number, running: number): Fact[] {
  if (!sessions) return []
  const facts: Fact[] = [[sessions, sessions === 1 ? 'session is deleted' : 'sessions are deleted']]
  if (running) facts.push([running, running === 1 ? 'stops' : 'stop'])
  return facts
}

export function useWorktreeSessions(path: string): { sessions: number; running: number } {
  return useStore(
    useShallow((s) => {
      const inside = s.sessions.filter((x) => x.worktree?.path === path)
      const running = inside.filter((x) => !atRest(effectiveStatus(sessionStatus(s, x.id) ?? x.status, s.tasks[x.id])))
      return { sessions: inside.length, running: running.length }
    })
  )
}

export function RemoveWorktreeSheet({
  worktree,
  facts,
  onClose
}: {
  worktree: ProjectWorktree
  facts: WorktreeFacts
  onClose: () => void
}) {
  const removeWorktree = useStore((s) => s.removeWorktree)
  const flashHint = useStore((s) => s.flashHint)
  const { sessions, running } = useWorktreeSessions(worktree.path)
  const work = wtFacts(facts)
  const leaving = sessionFacts(sessions, running)
  return (
    <ConfirmSheet
      label="Remove worktree"
      className="wt-remove"
      head={`Remove “${worktree.name}”?`}
      aside={
        <span className="wt-chip">
          <BranchMark />
          {worktree.branch}
        </span>
      }
      body={
        work.length + leaving.length > 0 ? (
          <>
            {work.length > 0 && <div>{factsLine(work)}</div>}
            {leaving.length > 0 && <div>{factsLine(leaving)}</div>}
          </>
        ) : undefined
      }
      danger={{
        label: 'Remove',
        title: worktree.createdBranch ? 'Deletes the folder, branch and this work' : 'Deletes the folder, keeps the branch',
        run: () => {
          log('worktree-remove', { sessions, running })
          removeWorktree(worktree.projectId, worktree.path).catch((e: unknown) =>
            flashHint(e instanceof Error ? e.message : String(e), 6000)
          )
        }
      }}
      onClose={onClose}
    />
  )
}
