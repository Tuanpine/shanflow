// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { VmMenu } from '../components/lib/VmMenu'
import { Gear } from '../components/icons'

export interface ReaderOpts {
  wrap: boolean
  syncScroll: boolean
  collapse: boolean
}

export function ReaderSettingsMenu({
  opts,
  onToggle
}: {
  opts: ReaderOpts
  onToggle: (k: keyof ReaderOpts) => void
}): React.JSX.Element {
  return (
    <VmMenu
      multi
      className="set-dd"
      buttonLabel=""
      buttonIcon={<Gear />}
      rungs={[
        { id: 'wrap', label: 'Wrap long lines', checked: opts.wrap },
        { id: 'syncScroll', label: 'Sync scroll', checked: opts.syncScroll }
      ]}
      title="Reader settings"
      label="Reader settings"
      onPick={(id) => onToggle(id as keyof ReaderOpts)}
    />
  )
}
