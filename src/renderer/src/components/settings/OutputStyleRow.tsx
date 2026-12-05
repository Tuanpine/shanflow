// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from '../../store'
import { CascadeSelect, SettingRow } from './controls'

export function useStyleOptions(): { value: string; label: string }[] {
  const styles = useStore((s) => s.account.claude?.outputStyles) ?? []
  return styles.filter((n) => n !== 'default').map((n) => ({ value: n, label: n }))
}

export function OutputStyleRow() {
  const value = useStore((s) => s.outputStyle)
  const setOutputStyle = useStore((s) => s.setOutputStyle)
  const options = useStyleOptions()
  return (
    <SettingRow label="Output style" teach="How Claude answers.">
      <CascadeSelect
        ariaLabel="Default output style"
        value={value}
        inheritLabel="Default"
        options={options}
        onChange={setOutputStyle}
      />
    </SettingRow>
  )
}
