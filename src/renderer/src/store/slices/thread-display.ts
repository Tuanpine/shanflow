// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SessionEngineIcons, StatusMark, ThinkingDisplay, WorkedSections } from '@shared/protocol'
import type { Slice } from './kit'
import { bestEffort } from '../best-effort'

const api = window.api

export interface ThreadDisplaySlice {
  thinkingDisplay: ThinkingDisplay
  thinkingClaims: Record<string, boolean>
  workedSections: WorkedSections
  statusMark: StatusMark
  sessionEngineIcons: SessionEngineIcons
  setThinkingDisplay(v: ThinkingDisplay): void
  setThinkingClaim(itemId: string, open: boolean): void
  setWorkedSections(v: WorkedSections): void
  setStatusMark(v: StatusMark): void
  setSessionEngineIcons(v: SessionEngineIcons): void
}

export const createThreadDisplaySlice: Slice<ThreadDisplaySlice> = (set) => ({
  thinkingDisplay: 'hidden',
  thinkingClaims: {},
  workedSections: 'collapsed',
  statusMark: 'animated',
  sessionEngineIcons: 'hover',
  setThinkingDisplay: (thinkingDisplay) => {
    set({ thinkingDisplay })
    bestEffort(api.saveSettings({ thinkingDisplay }), 'saveSettings')
  },
  setThinkingClaim: (itemId, open) => {
    set((s) => ({ thinkingClaims: { ...s.thinkingClaims, [itemId]: open } }))
  },
  setWorkedSections: (workedSections) => {
    set({ workedSections })
    bestEffort(api.saveSettings({ workedSections }), 'saveSettings')
  },
  setStatusMark: (statusMark) => {
    set({ statusMark })
    bestEffort(api.saveSettings({ statusMark }), 'saveSettings')
  },
  setSessionEngineIcons: (sessionEngineIcons) => {
    set({ sessionEngineIcons })
    bestEffort(api.saveSettings({ sessionEngineIcons }), 'saveSettings')
  }
})
