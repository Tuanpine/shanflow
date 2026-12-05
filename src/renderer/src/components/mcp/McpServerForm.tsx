// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { forwardRef, useImperativeHandle, useRef, useState } from 'react'
import type { McpConfigScope, McpServerConfig } from '@shared/protocol'
import { Close, Plus, Warn } from '../icons'
import { isCmdOrCtrl, isComposing } from '../lib/keyboard'
import { type FormSeed, type FormValues, type Transport, TRANSPORT_HINT, buildConfig, canSubmit } from './mcp-form-config'
import { McpFormRemove, McpScopeField } from './McpFormScope'

const saveError = (e: unknown): string =>
  `Couldn’t save the server: ${String(e instanceof Error ? e.message : e).replace(/^Error invoking remote method '[^']*': (Error: )?/, '')}`

export interface McpServerFormHandle {
  handleEscape(): boolean
}

export const McpServerForm = forwardRef<
  McpServerFormHandle,
  {
    initial: FormSeed
    submitLabel: string
    onSave: (name: string, config: McpServerConfig, scope: McpConfigScope) => Promise<void>
    onCancel: () => void
    onRemove?: (() => Promise<void>) | undefined
  }
>(function McpServerForm({ initial, submitLabel, onSave, onCancel, onRemove }, ref) {
  const [name, setName] = useState(initial.name)
  const [scope, setScope] = useState<McpConfigScope>(initial.scope)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [transport, setTransport] = useState<Transport>(initial.transport)
  const [command, setCommand] = useState(initial.command)
  const [args, setArgs] = useState(initial.args)
  const [url, setUrl] = useState(initial.url)
  const [description, setDescription] = useState(initial.description)
  const [envRows, setEnvRows] = useState(initial.envRows)

  const values: FormValues = { transport, command, args, url, description, envRows }
  const canSave = canSubmit(name, values)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const [opened] = useState(() => JSON.stringify([name, scope, values]))
  const dirty = JSON.stringify([name, scope, values]) !== opened

  useImperativeHandle(ref, () => ({
    handleEscape: () => {
      if (!dirty) return false
      cancelRef.current!.focus()
      return true
    }
  }))

  const submit = (): void => {
    if (!canSave || saving) return
    setSaving(true)
    setError(null)
    onSave(name.trim(), buildConfig(values), scope).catch((e: unknown) => {
      setError(saveError(e))
      setSaving(false)
    })
  }

  return (
    <form
      className="mcp-form-mode"
      onSubmit={(e) => {
        e.preventDefault()
        submit()
      }}
      onKeyDown={(e) => {
        if (e.key !== 'Enter' || !isCmdOrCtrl(e) || isComposing(e)) return
        e.preventDefault()
        submit()
      }}
    >
      <div className="mcp-field">
        <label className="mcp-flabel" htmlFor="mcpName">
          Server name
        </label>
        <div className="mcp-input mono">
          <input
            id="mcpName"
            autoFocus
            type="text"
            placeholder="e.g. filesystem"
            autoComplete="off"
            spellCheck={false}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="mcp-fhint">
          Lowercase identifier. Tools surface as <code>mcp__&lt;name&gt;__&lt;tool&gt;</code>.
        </div>
      </div>

      <div className="mcp-field">
        <label className="mcp-flabel" htmlFor="mcpDesc">
          Description <span className="mcp-foptional">optional</span>
        </label>
        <div className="mcp-input">
          <textarea
            id="mcpDesc"
            rows={2}
            placeholder="What this server is for — shown in the list."
            autoComplete="off"
            spellCheck={false}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>
      </div>

      <div className="mcp-field">
        <label className="mcp-flabel">Transport</label>
        <div className="seg mcp-seg" role="group" aria-label="Transport">
          {(['stdio', 'sse', 'http'] as Transport[]).map((t) => (
            <button
              key={t}
              type="button"
              className={transport === t ? 'active' : ''}
              onClick={() => setTransport(t)}
            >
              {t === 'stdio' ? 'stdio' : t.toUpperCase()}
            </button>
          ))}
        </div>
        <div className="mcp-fhint">{TRANSPORT_HINT[transport]}</div>
      </div>

      {transport === 'stdio' ? (
        <>
          <div className="mcp-field">
            <label className="mcp-flabel" htmlFor="mcpCmd">
              Command
            </label>
            <div className="mcp-input mono">
              <input
                id="mcpCmd"
                type="text"
                placeholder="npx"
                autoComplete="off"
                spellCheck={false}
                value={command}
                onChange={(e) => setCommand(e.target.value)}
              />
            </div>
          </div>
          <div className="mcp-field">
            <label className="mcp-flabel" htmlFor="mcpArgs">
              Arguments
            </label>
            <div className="mcp-input mono">
              <input
                id="mcpArgs"
                type="text"
                placeholder="-y @modelcontextprotocol/server-filesystem ./"
                autoComplete="off"
                spellCheck={false}
                value={args}
                onChange={(e) => setArgs(e.target.value)}
              />
            </div>
          </div>
        </>
      ) : (
        <div className="mcp-field">
          <label className="mcp-flabel" htmlFor="mcpUrl">
            Server URL
          </label>
          <div className="mcp-input mono">
            <input
              id="mcpUrl"
              type="text"
              placeholder="https://mcp.example.com/sse"
              autoComplete="off"
              spellCheck={false}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
        </div>
      )}

      <div className="mcp-field">
        <label className="mcp-flabel">
          {transport === 'stdio' ? 'Environment variables' : 'HTTP headers'}
        </label>
        <div className="mcp-env">
          {envRows.map((r, i) => (
            <div className="mcp-env-row" key={i}>
              <div className="mcp-input mono">
                <input
                  type="text"
                  placeholder="KEY"
                  autoComplete="off"
                  spellCheck={false}
                  value={r.key}
                  onChange={(e) =>
                    setEnvRows((rows) =>
                      rows.map((x, j) => (j === i ? { ...x, key: e.target.value } : x))
                    )
                  }
                />
              </div>
              <span className="mcp-env-eq">=</span>
              <div className="mcp-input mono">
                <input
                  type="text"
                  placeholder="value"
                  autoComplete="off"
                  spellCheck={false}
                  value={r.value}
                  onChange={(e) =>
                    setEnvRows((rows) =>
                      rows.map((x, j) => (j === i ? { ...x, value: e.target.value } : x))
                    )
                  }
                />
              </div>
              <button
                type="button"
                className="mcp-icon-btn"
                aria-label="Remove variable"
                data-tip="Remove variable"
                onClick={() => setEnvRows((rows) => rows.filter((_, j) => j !== i))}
              >
                <Close />
              </button>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="mcp-env-add"
          onClick={() => setEnvRows((rows) => [...rows, { key: '', value: '' }])}
        >
          <Plus />
          Add {transport === 'stdio' ? 'variable' : 'header'}
        </button>
      </div>

      <McpScopeField scope={scope} fixed={!!initial.editing} onChange={setScope} />

      {error && (
        <div className="mcp-warn" role="alert">
          <Warn />
          <div>{error}</div>
        </div>
      )}

      <div className="mcp-form-foot">
        <button type="submit" className="btn primary" disabled={!canSave || saving}>
          {saving ? 'Saving…' : submitLabel}
        </button>
        <button ref={cancelRef} type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        {onRemove && initial.editing ? (
          <McpFormRemove name={initial.editing} scope={initial.scope} onRemove={onRemove} />
        ) : (
          <span className="mcp-fhint">You’re adding it, so it’s approved. It starts with the next turn.</span>
        )}
      </div>
    </form>
  )
})
