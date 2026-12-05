// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AppState } from '../../keymap'
import type { Binding, Bindings } from '../../shortcuts/router'

const PILL: Record<'mode' | 'model' | 'effort', string> = {
  mode: '.pill.permission-mode',
  model: '.pill.model',
  effort: '.pill.effort'
}

const pill = (id: keyof typeof PILL): HTMLButtonElement | null =>
  document.querySelector<HTMLButtonElement>(`.composer-wrap ${PILL[id]}:not(:disabled)`)

const openPill = (id: keyof typeof PILL): Binding<AppState> => ({
  when: (s) => (s.view === 'session' || s.view === 'new') && !!pill(id),
  run: () => {
    const b = pill(id)!
    if (b.getAttribute('aria-expanded') !== 'true') b.click()
  }
})

export const pillBindings: Bindings<AppState> = {
  mode: openPill('mode'),
  model: openPill('model'),
  effort: openPill('effort')
}
