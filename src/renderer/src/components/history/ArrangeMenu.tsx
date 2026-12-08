// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useRef, useState } from 'react'
import type { SearchArrange } from '../../store/slices/search'
import { ChevronDown } from '../icons'
import { useDisclosure } from './disclosure'

const SORT_LABEL: Record<SearchArrange['sort'], string> = { date: 'Newest first', alphabet: 'A to Z' }
const GROUP_LABEL: Record<SearchArrange['group'], string> = { none: 'None', project: 'Project' }

export function ArrangeMenu({
  value,
  onChange
}: {
  value: SearchArrange
  onChange: (a: SearchArrange) => void
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  useDisclosure(rootRef, open, () => setOpen(false))

  const radio = (
    label: string,
    checked: boolean,
    apply: () => void
  ): React.JSX.Element => (
    <button role="menuitemradio" aria-checked={checked} onClick={apply}>
      {label}
    </button>
  )

  return (
    <div className={`dd dd-right${open ? ' open' : ''}`} ref={rootRef}>
      <button
        className="dd-btn"
        aria-haspopup="menu"
        data-tip="Sort and group"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="dd-cur">
          {SORT_LABEL[value.sort]}
          {value.group === 'project' && ' · by project'}
        </span>
        <ChevronDown className="cv" />
      </button>
      {open && (
        <div className="dd-menu" role="menu" aria-label="Arrange results">
          <span className="lbl">Sort</span>
          {radio(SORT_LABEL.date, value.sort === 'date', () => onChange({ ...value, sort: 'date' }))}
          {radio(SORT_LABEL.alphabet, value.sort === 'alphabet', () =>
            onChange({ ...value, sort: 'alphabet' })
          )}
          <div className="dd-sep" />
          <span className="lbl">Group by</span>
          {radio(GROUP_LABEL.none, value.group === 'none', () => onChange({ ...value, group: 'none' }))}
          {radio(GROUP_LABEL.project, value.group === 'project', () =>
            onChange({ ...value, group: 'project' })
          )}
        </div>
      )}
    </div>
  )
}
