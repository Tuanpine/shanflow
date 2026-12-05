// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AppState } from '../keymap'
import type { Bindings } from './router'
import { childrenOf } from '@shared/nesting'
import { jumpToPrompt } from '../components/thread/hooks/useStickyTurn'
import { trace } from '../components/lib/trace'
import { askPush } from '../components/changes/pushAsk'
import { turnRunning } from '../store/session-status'

const log = trace('app')

export function archiveTarget(s: AppState): string | undefined {
  const row = document.activeElement?.closest<HTMLElement>('[data-region="sidebar"] [data-session]')
  const live = (id: string | null | undefined): string | undefined =>
    id && s.sessions.some((x) => x.id === id) ? id : undefined
  return live(row?.dataset.session) ?? live(s.activeId)
}

function archive(s: AppState): void {
  const id = archiveTarget(s)!
  log('menu.archive', { sid: id })
  if (childrenOf(s.sessions, id).length === 0) return void s.archiveSession(id)
  const row = document.querySelector<HTMLElement>(`[data-region="sidebar"] [data-session="${CSS.escape(id)}"]`)
  row?.focus()
  row?.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', shiftKey: true, bubbles: true, cancelable: true }))
}

const running = (s: AppState): boolean => s.view === 'session' && turnRunning(s, s.activeId)

export async function askToPush(s: AppState): Promise<void> {
  const id = s.activeId!
  const vcs = await window.api.probeVcsCapabilities(id).catch(() => null)
  if (!vcs?.remote || vcs.unpushed.length === 0) return s.flashHint('Nothing to push', 2000)
  log('menu.push', { sid: id, unpushed: vcs.unpushed.length })
  askPush({ sessionId: id, branch: vcs.branch ?? 'HEAD', commits: vcs.unpushed })
  s.showSide()
  s.revealFacet('changes')
}

export const menuBindings: Bindings<AppState> = {
  addProject: { run: (s) => void s.addProject() },
  archive: { when: (s) => !!archiveTarget(s), run: archive },
  stop: { when: running, run: (s) => void (s.activeId && s.interrupt(s.activeId)) },
  jumpPrompt: { when: (s) => s.view === 'session', run: () => void jumpToPrompt() },
  push: { when: (s) => s.view === 'session' && !!s.activeId, run: (s) => void askToPush(s) },
  appMenu: { run: () => void window.api.popupAppMenu() }
}
