// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScheduleView } from '@shared/protocol'
import { useStore } from '../../store'
import type { RunFix } from './run-outcome'
import { useScheduleActions } from './schedule-actions'

const LABEL: Record<RunFix, string> = { 'sign-in': 'Sign in', 'choose-model': 'Choose a model' }

export function FixLink({ fix, view }: { fix: RunFix; view: ScheduleView }) {
  const openSettings = useStore((s) => s.openSettings)
  const act = useScheduleActions()
  return (
    <button
      type="button"
      className="fix"
      onClick={(e) => {
        e.stopPropagation()
        if (fix === 'sign-in') openSettings('codex')
        else act.edit(view)
      }}
    >
      {LABEL[fix]}
    </button>
  )
}
