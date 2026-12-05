// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store'
import type { McpConfigScope, McpServerConfig, McpServerFull, McpServerView } from '@shared/protocol'
import { trace } from './lib/trace'
import { isComposing } from './lib/keyboard'
import { Close } from './icons'
import { ModalShell } from './lib/overlay/ModalShell'
import { McpServerList } from './mcp/McpServerList'
import { McpCatalog, type McpCatalogHandle } from './mcp/McpCatalog'
import { McpServerForm, type McpServerFormHandle } from './mcp/McpServerForm'
import { saveMcpServerEdit } from './mcp/mcp-save'
import { selectMcpProject } from './mcp/mcp-project'
import {
  type FormSeed,
  seedBlank,
  seedFromEntry,
  seedFromServer
} from './mcp/mcp-form-config'
import { ESC, ownKeyTip } from './lib/keyHint'

const api = window.api
const log = trace('mcp')

const installed = (label: string): string => `${label} installed. It starts with the next turn.`

function heading(mode: 'list' | 'form' | 'catalog', installing: string | null, editing: string | null) {
  if (mode === 'catalog') return { eyebrow: 'Browse the MCP catalog', title: 'Discover servers' }
  if (mode === 'list') return { eyebrow: 'Connect tools & data', title: 'MCP servers' }
  if (installing !== null) return { eyebrow: 'Add your credentials to finish', title: `Install ${installing}` }
  return { eyebrow: 'Connect tools & data', title: editing ? `Edit ${editing}` : 'Add a server' }
}

export function McpModal() {
  const open = useStore((s) => s.mcpOpen)
  const close = useStore((s) => s.closeMcp)
  const openSettings = useStore((s) => s.openSettings)
  const projectId = useStore((s) => selectMcpProject(s)?.id)
  const rosterSessionId = useStore((s) => (s.mcpInitial?.mode === 'roster' ? s.mcpInitial.sessionId : undefined))
  const focus = useStore((s) => (s.mcpInitial?.mode === 'roster' ? s.mcpInitial.focus : undefined))

  const [servers, setServers] = useState<McpServerFull[]>([])
  const [mode, setMode] = useState<'list' | 'form' | 'catalog'>('list')
  const fromSettings = useRef(false)

  const [formSeed, setFormSeed] = useState<FormSeed | null>(null)
  const [formReturn, setFormReturn] = useState<'list' | 'catalog'>('list')
  const [installLabel, setInstallLabel] = useState('')
  const [formKey, setFormKey] = useState(0)

  const [flash, setFlash] = useState<string | null>(null)
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const acked = useRef<Set<string>>(new Set())
  const catalogRef = useRef<McpCatalogHandle>(null)
  const formRef = useRef<McpServerFormHandle>(null)
  const [catalogSearch, setCatalogSearch] = useState('')

  const refresh = (): Promise<McpServerFull[]> =>
    projectId ? api.listMcpServerConfigs(projectId).then((list) => (setServers(list), list)) : Promise.resolve([])

  const flashMsg = (msg: string): void => {
    setFlash(msg)
    if (flashTimer.current) clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlash(null), 2600)
  }

  const returnToSettings = (): void => {
    close()
    openSettings('claude')
  }

  const returnTo = (target: 'list' | 'catalog'): void => {
    if (target === 'list' && fromSettings.current) returnToSettings()
    else setMode(target)
  }

  const openForm = (seed: FormSeed, ret: 'list' | 'catalog', label: string): void => {
    setFormSeed(seed)
    setFormReturn(ret)
    setInstallLabel(label)
    setFormKey((k) => k + 1)
    setMode('form')
  }
  const openAdd = (): void => openForm(seedBlank(), 'list', '')
  const openEdit = (s: McpServerFull): void => openForm(seedFromServer(s), 'list', '')
  const editRow = (row: McpServerView): void => {
    void refresh().then((list) => {
      const s = list.find((x) => x.name === row.name && x.scope === row.source)
      if (s) openEdit(s)
    })
  }
  const openCatalog = (): void => {
    setCatalogSearch('')
    setMode('catalog')
    void refresh()
  }

  useEffect(() => {
    if (!open || !projectId) return
    let cancelled = false
    setFlash(null)
    const init = useStore.getState().mcpInitial
    fromSettings.current = init != null && init.mode !== 'roster'
    log('open', { mode: init?.mode ?? 'list', projectId, fromSettings: fromSettings.current })
    api.listMcpServerConfigs(projectId).then((list) => {
      if (cancelled) return
      setServers(list)
      if (init?.mode === 'add') openAdd()
      else if (init?.mode === 'catalog') openCatalog()
      else if (init?.mode === 'edit') {
        const s = list.find((x) => x.name === init.name)
        s ? openEdit(s) : setMode('list')
      } else setMode('list')
    })
    return () => {
      cancelled = true
    }
  }, [open, projectId])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape' || e.defaultPrevented || isComposing(e)) return
      e.preventDefault()
      if (mode === 'catalog' && catalogRef.current?.handleEscape()) return
      if (mode === 'form' && formRef.current?.handleEscape()) return
      if (mode === 'form') returnTo(formReturn)
      else if (mode === 'catalog') returnTo('list')
      else if (fromSettings.current) returnToSettings()
      else close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, mode, formReturn, close])

  if (!open || !projectId) return null

  const onSaveForm = async (name: string, config: McpServerConfig, scope: McpConfigScope): Promise<void> => {
    const before = formSeed?.editing ? { name: formSeed.editing, scope: formSeed.scope } : null
    log('save', { name, editing: before?.name ?? null, scope, transport: config.type, via: formReturn === 'catalog' ? 'catalog' : 'form' })
    await saveMcpServerEdit(api, projectId, { before, to: { name, scope }, config })
    void refresh()
    if (formReturn === 'catalog') flashMsg(installed(installLabel))
    returnTo(formReturn)
  }

  const onRemoveForm = async (): Promise<void> => {
    if (!formSeed?.editing) return
    log('remove', { name: formSeed.editing, scope: formSeed.scope, via: 'form' })
    await api.removeMcpServer(projectId, formSeed.scope, formSeed.editing)
    returnTo('list')
  }

  const editing = formSeed?.editing ?? null
  const installedNames = new Set(servers.map((s) => s.name))
  const head = heading(mode, formReturn === 'catalog' ? installLabel : null, editing)

  return (
    <ModalShell
      label="MCP servers"
      onScrimClick={close}
      overlayClass="mcp-overlay"
      modalClass={`mcp-modal${mode === 'form' ? ' show-form' : ''}`}
    >
      <div className="modal-h mcp-h">
        {mode !== 'list' && (
          <button
            className="mcp-back"
            onClick={() => returnTo(mode === 'form' ? formReturn : 'list')}
            data-tip="Back" {...ownKeyTip(ESC)}
            aria-label="Back"
          >
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
          </button>
        )}
        <div className="mcp-htitle">
          <div className="eyebrow">{head.eyebrow}</div>
          <h2>{head.title}</h2>
        </div>
        <button className="x" onClick={close} data-tip="Close" {...ownKeyTip(ESC)}>
          <Close />
        </button>
      </div>

      <div className="modal-body mcp-body">
        {mode === 'list' && (
          <McpServerList
            projectId={projectId}
            sessionId={rosterSessionId}
            focus={focus}
            onAdd={openAdd}
            onBrowse={openCatalog}
            onEdit={editRow}
            onAppSettings={returnToSettings}
          />
        )}

        {mode === 'catalog' && (
          <McpCatalog
            ref={catalogRef}
            projectId={projectId}
            installedNames={installedNames}
            acked={acked}
            search={catalogSearch}
            onSearch={setCatalogSearch}
            onKeyedInstall={(e) => openForm(seedFromEntry(e), 'catalog', e.name)}
            onInstalled={(label) => {
              void refresh()
              flashMsg(installed(label))
            }}
            onInstallFailed={(label) => flashMsg(`Couldn’t install ${label}.`)}
          />
        )}

        {mode === 'form' && formSeed && (
          <McpServerForm
            ref={formRef}
            key={formKey}
            initial={formSeed}
            submitLabel={formReturn === 'catalog' ? 'Install server' : editing ? 'Save' : 'Add server'}
            onSave={onSaveForm}
            onRemove={editing ? onRemoveForm : undefined}
            onCancel={() => returnTo(formReturn)}
          />
        )}
      </div>

      {flash && (
        <div className="mcp-flash show" role="status" aria-live="polite">
          <svg fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
            <path d="M20 6 9 17l-5-5" />
          </svg>
          {flash}
        </div>
      )}
    </ModalShell>
  )
}
