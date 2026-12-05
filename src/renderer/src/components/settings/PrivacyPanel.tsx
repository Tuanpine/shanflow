// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AnalyticsStatus } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { USAGE_DATA } from '../usage-data/copy'
import { SettingRow, Switch } from './controls'

const log = trace('settings')

export function PrivacyPanel({ status }: { status: AnalyticsStatus }) {
  const setConsent = useStore((s) => s.setAnalyticsConsent)
  const on = status.consent === 'on'
  return (
    <SettingRow label={USAGE_DATA.title} consq={USAGE_DATA.sub}>
      <Switch
        on={on}
        ariaLabel={USAGE_DATA.title}
        onChange={(next) => {
          log('usage-data', { on: next })
          void setConsent(next)
        }}
      />
    </SettingRow>
  )
}
