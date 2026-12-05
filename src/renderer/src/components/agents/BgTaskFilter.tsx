// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RosterFilter, Species } from '../../tasks/roster-view'
import { FilterIcon } from './bgGlyphs'
import { trace } from '../lib/trace'

const log = trace('tasks')

const SPECIES: { id: Species; label: string }[] = [
  { id: 'agent', label: 'Sub-agents' },
  { id: 'command', label: 'Commands' },
  { id: 'monitor', label: 'Monitors' },
  { id: 'workflow', label: 'Workflows' }
]

export function BgTaskFilter({
  active,
  onPick
}: {
  active: Set<Species>
  onPick: (id: RosterFilter) => void
}) {
  const pick = (id: RosterFilter): void => {
    log('roster.filter', { filter: id })
    onPick(id)
  }
  const chip = (id: RosterFilter, label: string, on: boolean): React.JSX.Element => (
    <button
      key={id}
      className={`bt-fchip${on ? ' cur' : ''}`}
      aria-pressed={on}
      aria-label={label}
      data-tip={label}
      onClick={() => pick(id)}
    >
      <FilterIcon filter={id} />
    </button>
  )

  return (
    <div className="bt-filter" role="group" aria-label="Filter by task type">
      {chip('all', 'All', active.size === 0)}
      <span className="bt-fsep" aria-hidden="true" />
      {SPECIES.map((s) => chip(s.id, s.label, active.has(s.id)))}
    </div>
  )
}
