// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { McpCatalogEntry } from '@shared/protocol'
import { FilterField } from '../lib/FilterField'
import { trace } from '../lib/trace'
import { configFromEntry } from './mcp-form-config'
import { isComposing } from '../lib/keyboard'
import { onFilterEscape } from '../lib/overlay/escape'
import { McpAckSheet } from './McpAckSheet'

const api = window.api
const log = trace('mcp')

export interface McpCatalogHandle {
  handleEscape(): boolean
}

export const McpCatalog = forwardRef<
  McpCatalogHandle,
  {
    projectId: string
    installedNames: Set<string>
    acked: RefObject<Set<string>>
    search: string
    onSearch: (v: string) => void
    onKeyedInstall: (e: McpCatalogEntry) => void
    onInstalled: (label: string, id: string) => void
    onInstallFailed: (label: string) => void
  }
>(function McpCatalog(
  { projectId, installedNames, acked, search, onSearch, onKeyedInstall, onInstalled, onInstallFailed },
  ref
) {
  const [catalog, setCatalog] = useState<McpCatalogEntry[]>([])
  const [pendingAck, setPendingAck] = useState<McpCatalogEntry | null>(null)
  const [ackRemember, setAckRemember] = useState(false)
  const pendingRef = useRef<McpCatalogEntry | null>(null)
  pendingRef.current = pendingAck

  useEffect(() => {
    api.listMcpCatalog().then(setCatalog)
  }, [])

  useImperativeHandle(ref, () => ({
    handleEscape() {
      if (pendingRef.current) {
        setPendingAck(null)
        return true
      }
      return false
    }
  }))

  const proceedInstall = (e: McpCatalogEntry): void => {
    log('catalog-install', { id: e.id, verify: e.verify, keyed: !!e.secret })
    if (e.secret) return onKeyedInstall(e)
    api.saveMcpServer(projectId, 'local', e.id, configFromEntry(e)).then(
      () => onInstalled(e.name, e.id),
      (err: unknown) => {
        log.error('catalog-install-failed', { id: e.id, error: String(err) })
        onInstallFailed(e.name)
      }
    )
  }

  const tryInstall = (e: McpCatalogEntry): void => {
    if (e.verify === 'community' && !acked.current.has(e.id)) {
      setAckRemember(false)
      setPendingAck(e)
      return
    }
    proceedInstall(e)
  }

  const confirmAck = (): void => {
    const e = pendingAck
    if (!e) return
    if (ackRemember)
      catalog.filter((x) => x.verify === 'community').forEach((x) => acked.current.add(x.id))
    else acked.current.add(e.id)
    setPendingAck(null)
    proceedInstall(e)
  }

  const q = search.trim().toLowerCase()
  const filteredCatalog = catalog.filter(
    (e) => !q || e.name.toLowerCase().includes(q) || e.desc.toLowerCase().includes(q)
  )

  const catCard = (e: McpCatalogEntry) => (
    <div className="mcp-cat-card" key={e.id}>
      <div className="mcp-cat-top">
        <span className="mcp-cat-name">{e.name}</span>
        {e.verify === 'official' ? (
          <span className="mcp-badge official">
            <svg fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Official
          </span>
        ) : (
          <span className="mcp-badge community">
            <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            Community
          </span>
        )}
        <span className="mcp-type">{e.transport}</span>
      </div>
      <p className="mcp-cat-desc">{e.desc}</p>
      <div className="mcp-cat-foot">
        <span className="mcp-cat-src" data-tip={e.source}>
          <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14 21 3" />
          </svg>
          {e.source}
        </span>
        {installedNames.has(e.id) ? (
          <span className="mcp-cat-done">
            <svg fill="none" stroke="currentColor" strokeWidth="2.2" viewBox="0 0 24 24">
              <path d="M20 6 9 17l-5-5" />
            </svg>
            Installed
          </span>
        ) : (
          <button className="btn primary mcp-cat-install" onClick={() => tryInstall(e)}>
            {e.secret && (
              <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M21 2l-2 2m-7.6 7.6a5 5 0 1 1-7 7 5 5 0 0 1 7-7zm0 0L15 8m0 0 3 3 3-3-3-3" />
              </svg>
            )}
            Install
          </button>
        )}
      </div>
    </div>
  )

  return (
    <>
      <FilterField
        icon
        className="mcp-search"
        placeholder="Search servers — GitHub, Postgres, Slack…"
        autoFocus
        value={search}
        onChange={(e) => onSearch(e.target.value)}
        onKeyDown={(e) => {
          if (isComposing(e)) return
          onFilterEscape(search, () => onSearch(''))(e)
          if (e.key === 'Enter') log('catalog-search', { q: search.trim(), matches: filteredCatalog.length })
        }}
      />

      <section className="mcp-cat-sec">
        <div className="mcp-cat-sec-h">
          <svg className="mcp-pin" fill="currentColor" viewBox="0 0 24 24">
            <path d="M12 2l2.9 6.3 6.9.7-5.1 4.6 1.4 6.8L12 17.8 5.9 20.4l1.4-6.8L2.2 9l6.9-.7z" />
          </svg>
          Featured
        </div>
        {filteredCatalog.length === 0 ? (
          <div className="mcp-cat-empty">No servers match your search.</div>
        ) : (
          <div className="mcp-cat-grid">{filteredCatalog.map(catCard)}</div>
        )}
      </section>

      {pendingAck && (
        <McpAckSheet
          name={pendingAck.name}
          remember={ackRemember}
          onRemember={setAckRemember}
          onCancel={() => setPendingAck(null)}
          onInstall={confirmAck}
        />
      )}
    </>
  )
})
