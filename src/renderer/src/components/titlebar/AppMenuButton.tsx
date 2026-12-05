// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { keyTip } from '../lib/chords'

export function AppMenuButton() {
  return (
    <button
      className="tb-btn tb-appmenu"
      aria-label="Application menu"
      aria-haspopup="menu"
      data-tip="Menu"
      {...keyTip('appMenu')}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect()
        void window.api.popupAppMenu({ x: Math.round(r.left), y: Math.round(r.bottom) })
      }}
    >
      <svg width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" viewBox="0 0 24 24">
        <path d="M4 7h16M4 12h16M4 17h16" />
      </svg>
    </button>
  )
}
