// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { QuitProcess, SignInShell } from '@shared/protocol'

export interface ProcessRowText {
  name: string
  mono: boolean
  where: string
  tip: string
  show?: string
}

const SIGN_IN: Record<SignInShell, { command: string; engine: string }> = {
  claude: { command: 'claude auth login', engine: 'Claude' },
  antigravity: { command: 'agy acp --login', engine: 'Antigravity' }
}

const inProject = (project: string | undefined): string => (project ? ` — ${project}` : '')

export function processRowText(p: QuitProcess, owner: { session?: string; project?: string }): ProcessRowText {
  switch (p.kind) {
    case 'terminal':
      return {
        name: p.command ?? p.name,
        mono: p.command !== undefined,
        where: p.command === undefined ? '' : p.name,
        tip: `Terminal “${p.name}” in ${owner.session || 'Untitled session'}${inProject(owner.project)}`,
        show: p.name
      }
    case 'run': {
      const step = p.step ? `step ${p.step.at} of ${p.step.of}` : ''
      const on = step ? `, on ${step}` : ''
      return {
        name: p.name,
        mono: false,
        where: step,
        tip: `Smart run “${p.name}”${on}${inProject(owner.project)}${p.stops ? '. Its stop script still runs.' : ''}`,
        show: p.name
      }
    }
    case 'sign-in':
      return { name: SIGN_IN[p.engine].command, mono: true, where: 'Sign-in', tip: `ShanFlow’s sign-in to ${SIGN_IN[p.engine].engine}` }
  }
}

export const processKey = (p: QuitProcess): string =>
  p.kind === 'terminal' ? p.terminalId : p.kind === 'run' ? p.runId : `sign-in:${p.engine}`
