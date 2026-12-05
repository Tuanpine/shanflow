// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from './state/bound'

const LINES = 'M2.5 4h11M2.5 8h6M2.5 12h6'
const AWAY = 'M13.5 7.5 11 10l2.5 2.5'
const BACK = 'M11 7.5l2.5 2.5-2.5 2.5'

export function ListToggle(): React.JSX.Element {
  const off = useStore((s) => s.browserListOff)
  const toggle = useStore((s) => s.toggleBrowserList)
  const says = off ? 'Show pages' : 'Hide pages'
  return (
    <button className="ico-btn bw-list-btn" aria-expanded={!off} data-tip={says} aria-label={says} onClick={toggle}>
      <svg viewBox="0 0 16 16" strokeLinecap="round" strokeLinejoin="round">
        <path d={LINES + (off ? BACK : AWAY)} />
      </svg>
    </button>
  )
}
