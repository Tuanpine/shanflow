// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { ENGINE_IDS } from '@shared/engines'
import { useStore } from '../../store'
import { repeatsOf } from '../../store/schedule-selectors'
import { SANDBOX_UNSAVED } from '../settings/options'
import type { AppCommand, AppCommandCtx } from './app-commands'

const ALL = ENGINE_IDS
const CLAUDE = ['claude'] as const

const FULL_CHANGELOG = 'https://github.com/anthropics/claude-code/blob/main/CHANGELOG.md'

async function showVersion({ s }: AppCommandCtx): Promise<void> {
  if (!s.account.claude?.version) await s.refreshAccount()
  const v = useStore.getState().account.claude?.version
  if (v) s.flashHint(`Claude Code ${v}`, 3000)
  else s.openSettings('claude')
}

function showLoops({ s, sessionId }: AppCommandCtx): void {
  if (repeatsOf(s.schedules, sessionId!).length) return useStore.setState({ schedulePopFor: sessionId })
  const session = s.sessions.find((x) => x.id === sessionId)!
  s.openScheduleForm({ target: { kind: 'session', sessionId: session.id }, projectId: session.projectId })
}

export function releaseNotesFrom(changelog: string, version: string | undefined, count = 10): string {
  const sections = changelog.split(/^## /m).slice(1)
  const from = Math.max(0, sections.findIndex((sec) => sec.split(/\s/, 1)[0] === version))
  return [...sections.slice(from, from + count).map((sec) => `## ${sec.trimEnd()}`), `[Full changelog](${FULL_CHANGELOG})`].join('\n\n')
}

const FETCHING = 'Getting the release notes…'

async function showReleaseNotes({ s }: AppCommandCtx): Promise<void> {
  s.flashHint(FETCHING, 8000)
  const changelog = await window.api.getClaudeReleaseNotes()
  if (!changelog) return s.flashHint('Couldn’t load the release notes', 3000)
  useStore.setState((now) => (now.hint === FETCHING ? { hint: null } : {}))
  const v = useStore.getState().account.claude?.version
  useStore.getState().glanceInline('Claude Code release notes.md', { id: `release-notes-${v}`, text: releaseNotesFrom(changelog, v) })
}

function viewedProject(s: AppCommandCtx['s'], sessionId: string | null): string | null {
  return s.sessions.find((x) => x.id === sessionId)?.projectId ?? s.selectedProjectId
}

function sandbox({ s, sessionId }: AppCommandCtx, arg: string): void {
  const pattern = /^exclude\s+(.+)$/i.exec(arg)?.[1]!.trim().replace(/^["']|["']$/g, '')
  const projectId = viewedProject(s, sessionId)
  if (!pattern || !projectId) return s.openSettings('projpermissions')
  window.api.setSandboxSettings(projectId, { exclude: pattern }).then(
    () => s.flashHint(`“${pattern}” now runs outside the sandbox`, 3000),
    () => s.flashHint(SANDBOX_UNSAVED, 4000)
  )
}

export const CLI_SCREEN_COMMANDS: AppCommand[] = [
  { name: 'version', description: 'Claude Code’s version', engines: CLAUDE, newView: true, run: (ctx) => void showVersion(ctx) },
  { name: 'release-notes', description: 'What’s new in Claude Code', engines: CLAUDE, newView: true, run: (ctx) => void showReleaseNotes(ctx) },
  { name: 'loops', description: 'Repeats in this session', engines: ALL, newView: false, run: showLoops },
  { name: 'skill-doctor', description: 'Unused skills and their context cost', engines: CLAUDE, newView: false, run: ({ s }) => s.openSettings('skillsproj') },
  {
    name: 'sandbox',
    description: 'Sandbox for commands',
    argumentHint: 'exclude "pattern"',
    engines: CLAUDE,
    newView: true,
    when: () => window.api.platform !== 'win32',
    run: sandbox
  }
]
