// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import type { OptionOverrides } from '@shared/protocol'

type AppState = ReturnType<typeof useStore.getState>

export function applyOption(s: AppState, patch: OptionOverrides): void {
  if (s.activeId) s.setSessionOption(s.activeId, patch)
  else s.setNewOpts(patch)
}

export function useOptionCascade(): {
  activeId: string | null
  setOption: (patch: OptionOverrides) => void
  scope: () => string
} {
  const activeId = useStore((s) => s.activeId)
  const setOption = (patch: OptionOverrides): void => applyOption(useStore.getState(), patch)
  const scope = (): string => (activeId ? 'session' : 'new')
  return { activeId, setOption, scope }
}
