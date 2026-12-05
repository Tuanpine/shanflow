// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../store'
import { History } from './History'

export function SearchOverlay(): React.JSX.Element | null {
  const overlay = useStore((s) => s.searchOverlay)
  const close = useStore((s) => s.closeSearchOverlay)
  if (!overlay) return null
  return (
    <div className="search-scrim" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className={overlay === 'popover' ? 'search-pop' : 'search-float'}>
        <History host={overlay} />
      </div>
    </div>
  )
}
