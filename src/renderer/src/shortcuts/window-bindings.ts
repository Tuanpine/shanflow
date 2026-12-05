// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { runCommand, type Binding, type Bindings } from './router'
import { findCommands, findSteps, openFind } from './findTargets'

export function runMenuCommands(): () => void {
  return window.api.onMenuCommand((id) => void runCommand(id))
}

export interface ViewerKeys {
  findOpen: boolean
  tabIds: readonly string[]
  activeTab: string | null
  selectTab(id: string): void
  openFind(): void
  closeFind(): void
  resetZoom(): void
  stepZoom(dir: 1 | -1): void
  closeTab(): void
  maximized: boolean
  restore(): void
}

const stepTab = (dir: 1 | -1): Binding<ViewerKeys> => ({
  when: (s) => s.tabIds.length > 1,
  run: (s) => {
    const n = s.tabIds.length
    const at = s.tabIds.indexOf(s.activeTab ?? '')
    s.selectTab(s.tabIds[at < 0 ? (dir < 0 ? n - 1 : 0) : (at + dir + n) % n]!)
  }
})

export const VIEWER_BINDINGS: Bindings<ViewerKeys> = {
  find: { run: (s) => void (openFind() || s.openFind()) },
  ...findSteps,
  zoomIn: { run: (s) => s.stepZoom(1) },
  zoomOut: { run: (s) => s.stepZoom(-1) },
  zoomReset: { run: (s) => s.resetZoom() },
  close: { run: (s) => s.closeTab() },
  'tab.prev': stepTab(-1),
  'tab.next': stepTab(1)
}

export function viewerEscape(e: KeyboardEvent, s: ViewerKeys): void {
  if (s.findOpen) {
    e.preventDefault()
    s.closeFind()
  } else if (s.maximized) {
    e.preventDefault()
    s.restore()
  }
}

export interface ReviewKeys {
  commitError: unknown
  pushFailure: unknown
  clearErrors(): void
  askPush(): void
}

export const REVIEW_BINDINGS: Bindings<ReviewKeys> = {
  ...findCommands,
  close: { run: () => window.close() },
  push: { run: (s) => s.askPush() }
}

export function reviewEscape(e: KeyboardEvent, s: ReviewKeys): void {
  if (!s.commitError && !s.pushFailure) return
  e.preventDefault()
  s.clearErrors()
}
