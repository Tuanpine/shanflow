// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { fastOffered, fastOn, toggleFast } from './fast-mode'

export function FastSwitch() {
  const offered = useStore(fastOffered)
  const on = useStore(fastOn)
  if (!offered) return null
  return (
    <button
      type="button"
      role="menuitemcheckbox"
      aria-checked={on}
      className="model-option fast-opt"
      onClick={() => toggleFast(useStore.getState())}
    >
      <span className="model-name">Fast</span>
      <span className={`mini-switch${on ? ' on' : ''}`} aria-hidden="true">
        <i />
      </span>
    </button>
  )
}

export function FastMark() {
  const shown = useStore((s) => fastOn(s) && fastOffered(s))
  if (!shown) return null
  return (
    <svg className="fast-mark" viewBox="0 0 10 10" fill="currentColor" aria-label="Fast" role="img" data-tip="Fast">
      <path d="M6 0.5 1.5 5.8h3L4 9.5l4.5-5.3h-3z" />
    </svg>
  )
}
