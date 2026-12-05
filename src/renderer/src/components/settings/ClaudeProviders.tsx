// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { ProviderStatus } from '@shared/protocol'
import { PROVIDERS } from '@shared/providers'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { InfoDot, ResetLink, Switch } from './controls'
import { isComposing } from '../lib/keyboard'
import { FactDot } from '../lib/FactDot'

const log = trace('settings')

const TIER_HINT: Record<ProviderStatus['tier'], string> = {
  passthrough: 'Anthropic-compatible endpoint',
  translate: 'Translated in-app',
  router: 'Your own local router'
}

export function ClaudeProviders() {
  const providers = useStore((s) => s.providers)
  const keyStoreAvailable = providers.every((p) => p.keyStoreAvailable)

  return (
    <>
      {!keyStoreAvailable && (
        <div className="set-row">
          <div className="info">
            <span className="lbl-row">
              <b>Provider keys unavailable</b>
            </span>
            <span className="consq">
              OS-level encryption is unavailable, so provider keys can’t be stored securely on this
              machine. Provider routing is disabled.
            </span>
          </div>
          <div className="ctl" />
        </div>
      )}

      {providers.map((p) => (
        <ProviderRow key={p.id} p={p} disabled={!keyStoreAvailable} />
      ))}
    </>
  )
}

function ProviderRow({ p, disabled }: { p: ProviderStatus; disabled: boolean }) {
  const setProviderKey = useStore((s) => s.setProviderKey)
  const clearProviderKey = useStore((s) => s.clearProviderKey)
  const saveProviderSettings = useStore((s) => s.saveProviderSettings)
  const [keyDraft, setKeyDraft] = useState('')

  const saveKey = async () => {
    const key = keyDraft.trim()
    if (!key) return
    log('write', { scope: 'app', key: `providers.${p.id}.key` })
    await setProviderKey(p.id, key)
    setKeyDraft('')
  }

  const save = <K extends string, V>(key: K, value: V, patch: object): void => {
    log('write', { scope: 'app', key: `providers.${p.id}.${key}`, value })
    void saveProviderSettings(p.id, patch)
  }

  return (
    <>
      <div className="set-row" data-teach={p.note}>
        <div className="info">
          <span className="lbl-row">
            <b>{p.label}</b>
            <InfoDot teach={`${TIER_HINT[p.tier]}. ${p.note} Your key is stored in the OS keychain — never in logs.`} />
          </span>
        </div>
        <div className={`ctl${p.hasKey ? ' overridden' : ''}`}>
          {p.hasKey && (
            <span className="prov-state num">
              key
              <FactDot />
              saved
            </span>
          )}
          {p.hasKey && p.enabled && (
            <ResetLink
              label="remove key"
              onClick={() => {
                log('write', { scope: 'app', key: `providers.${p.id}.key`, value: 'cleared' })
                void clearProviderKey(p.id)
              }}
            />
          )}
          <Switch
            ariaLabel={`Enable ${p.label}`}
            on={p.enabled}
            onChange={(on) => !disabled && save('enabled', on, { enabled: on })}
          />
        </div>
      </div>

      {p.enabled && (
        <div className="prov-config">
          <input
            className="set-input"
            type="password"
            placeholder={p.hasKey ? 'Key saved — paste to replace' : 'Paste API key'}
            value={keyDraft}
            disabled={disabled}
            onChange={(e) => setKeyDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isComposing(e)) void saveKey()
            }}
            aria-label={`${p.label} API key`}
          />
          <button className="btn" disabled={disabled || !keyDraft.trim()} onClick={() => void saveKey()}>
            Save key
          </button>
          <input
            className={`set-input${p.insecureHost ? ' invalid' : ''}`}
            type="text"
            placeholder={`Host — default ${PROVIDERS[p.id].baseUrl}`}
            defaultValue={p.baseUrl}
            aria-label={`${p.label} base URL`}
            onBlur={(e) => {
              const baseUrl = e.target.value.trim()
              if (baseUrl !== p.baseUrl) save('baseUrl', baseUrl, { baseUrl })
            }}
          />
          <input
            className="set-input"
            type="text"
            placeholder="Custom models (comma-separated) — optional"
            defaultValue={p.models.join(', ')}
            aria-label={`${p.label} models`}
            onBlur={(e) => {
              const models = e.target.value.split(',').map((m) => m.trim()).filter(Boolean)
              if (models.join(',') !== p.models.join(',')) save('models', models, { models })
            }}
          />
          {p.insecureHost && (
            <div className="prov-insecure">
              <Switch
                ariaLabel={`Allow insecure http for ${p.label}`}
                on={p.allowInsecureHost}
                onChange={(on) => save('allowInsecureHost', on, { allowInsecureHost: on })}
              />
              <span className="consq" role="alert">
                Allow insecure http — this host isn’t encrypted, so your API key is sent in
                plaintext.
              </span>
            </div>
          )}
        </div>
      )}
    </>
  )
}
