// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useState } from 'react'
import { trace } from '../lib/trace'
import { SettingRow, Switch } from './controls'

const api = window.api
const log = trace('settings')

const LABEL = 'Computer use'

export function ComputerUseRow() {
  const [on, setOn] = useState(false)
  useEffect(() => {
    api.getSettings().then((s) => setOn(s.computerUse === 'on'))
  }, [])
  if (api.platform === 'linux') return null
  const change = (next: boolean): void => {
    log('write', { scope: 'app', key: 'computerUse', value: next })
    setOn(next)
    void api.saveSettings({ computerUse: next ? 'on' : 'off' })
  }
  return (
    <SettingRow
      label={LABEL}
      teach="Lets agents see your screen and use the mouse and keyboard, only in the apps you allow for each session."
    >
      <Switch ariaLabel={LABEL} on={on} onChange={change} />
    </SettingRow>
  )
}
