// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { McpConfigScope } from '@shared/protocol'
import { WHO } from './mcp-form-config'
import { McpRemoveSheet } from './McpRemoveSheet'

export function McpScopeField({
  scope,
  fixed,
  onChange
}: {
  scope: McpConfigScope
  fixed: boolean
  onChange: (scope: McpConfigScope) => void
}) {
  return (
    <div className="mcp-field">
      <span className="mcp-flabel">Who it’s for</span>
      {fixed ? (
        WHO.filter(([value]) => value === scope).map(([value, label, gloss]) => (
          <div className="mcp-fixed-scope" key={value}>
            {label}
            <span>{gloss}</span>
          </div>
        ))
      ) : (
        <div className="mcp-scopes" role="radiogroup" aria-label="Who it’s for">
          {WHO.map(([value, label, gloss]) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={scope === value}
              className={`mcp-scope-opt${scope === value ? ' on' : ''}`}
              onClick={() => onChange(value)}
            >
              <span className="rd" />
              <span>
                {label}
                <span className="g">{gloss}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {scope === 'project' && (
        <div className="mcp-guardrail" role="note">
          <svg viewBox="0 0 16 16" fill="none" strokeWidth="1.5" stroke="currentColor">
            <rect x="2.5" y="6.5" width="11" height="7" rx="1.5" />
            <path d="M5 6.5V5a3 3 0 016 0v1.5" />
          </svg>
          <p>
            <b>Keep secrets in environment variables.</b> Reference them as <b>{'${NAME}'}</b>. <code>.mcp.json</code> is
            a file in your repo, and a pasted token would be committed with it.
          </p>
        </div>
      )}
    </div>
  )
}

export function McpFormRemove({ name, scope, onRemove }: { name: string; scope: McpConfigScope; onRemove: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false)
  const [failed, setFailed] = useState(false)
  const remove = (): void => {
    setFailed(false)
    onRemove().catch(() => setFailed(true))
  }
  return (
    <>
      {failed && (
        <span className="mcp-bad" role="alert">
          Couldn’t remove it.
        </span>
      )}
      <button type="button" className="btn danger mcp-rm" onClick={() => setConfirming(true)}>
        Remove…
      </button>
      {confirming && <McpRemoveSheet name={name} scope={scope} onRemove={remove} onClose={() => setConfirming(false)} />}
    </>
  )
}
