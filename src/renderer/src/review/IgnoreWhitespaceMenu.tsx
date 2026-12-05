// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiffIgnore } from '@shared/protocol'
import { VmMenu } from '../components/lib/VmMenu'

const IGNORE_VALUE: Record<DiffIgnore, string> = {
  none: 'None',
  space: 'Whitespace',
  blank: 'Empty lines',
  all: 'Whitespace & Empty lines'
}

export function IgnoreWhitespaceMenu({
  ignore,
  onIgnore
}: {
  ignore: DiffIgnore
  onIgnore: (i: DiffIgnore) => void
}): React.JSX.Element {
  const space = ignore === 'space' || ignore === 'all'
  const blank = ignore === 'blank' || ignore === 'all'
  const combine = (sp: boolean, bl: boolean): DiffIgnore =>
    sp && bl ? 'all' : sp ? 'space' : bl ? 'blank' : 'none'
  return (
    <VmMenu
      multi
      className={`ws-dd${ignore !== 'none' ? ' on' : ''}`}
      tag="Ignore:"
      buttonLabel={IGNORE_VALUE[ignore]}
      rungs={[
        { id: 'space', label: 'Whitespace', checked: space },
        { id: 'blank', label: 'Empty lines', checked: blank }
      ]}
      title="Ignore whitespace"
      label="Ignore whitespace"
      onPick={(id) => onIgnore(id === 'space' ? combine(!space, blank) : combine(space, !blank))}
    />
  )
}
