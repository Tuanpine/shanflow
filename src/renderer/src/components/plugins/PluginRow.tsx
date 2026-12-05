// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { PluginPart, PluginView } from '@shared/protocol'
import { Trash } from '../icons'
import { FactDot, Facts } from '../lib/FactDot'
import { ALSO, CHANGED_TIP, DETAIL_LABEL, bringsLine, countsOf, heldHooksNote, plural } from './plugin-copy'

export interface PluginRowActions {
  setEnabled(enabled: boolean): void
  uninstall(): void
  trust?: () => void
  openServer?: (server: string) => void
}

interface RowProps {
  p: PluginView
  opened: boolean
  onOpen(): void
  changed: boolean
  marked: boolean
  error?: string | undefined
  acts: PluginRowActions
}

const held = (p: PluginView): boolean => p.hooks === 'untrusted' || p.hooks === 'changed'
const named = (p: PluginView, kind: PluginPart['kind']): PluginPart[] => p.parts.filter((x) => x.kind === kind)

function Notes({ p, error, acts }: Pick<RowProps, 'p' | 'error' | 'acts'>) {
  const signIns = named(p, 'apps').filter((a) => a.signInUrl)
  return (
    <>
      {held(p) && acts.trust && (
        <div className="plg-x">
          <span>{heldHooksNote(p.hooks === 'changed')}</span>
          <button type="button" className="btn" onClick={acts.trust}>
            Trust
          </button>
        </div>
      )}
      {signIns.map((app) => (
        <div className="plg-x" key={app.name}>
          <span>{app.name} needs a sign-in.</span>
          <a className="btn" href={app.signInUrl} target="_blank" rel="noreferrer" data-tip="Opens browser">
            Connect ↗
          </a>
        </div>
      ))}
      {error && <div className="plg-x bad">{error}</div>}
    </>
  )
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <>
      <span className="k">{label}</span>
      <span className="v">{children}</span>
    </>
  )
}

function Detail({ p, acts }: Pick<RowProps, 'p' | 'acts'>) {
  if (p.failure)
    return (
      <div className="plg-det">
        <div className="plg-err">
          Couldn’t read {p.name}.<code>{p.failure}</code>
        </div>
      </div>
    )
  const also = countsOf(p.parts).filter((c) => ALSO.has(c.kind))
  const list = (kind: keyof typeof DETAIL_LABEL, render: (x: PluginPart, i: number) => React.ReactNode, tail?: React.ReactNode) =>
    named(p, kind).length > 0 && (
      <DetailRow label={DETAIL_LABEL[kind]}>
        {named(p, kind).map(render)}
        {tail}
      </DetailRow>
    )
  return (
    <div className="plg-det">
      {list('skills', (x) => <span key={x.name}>{x.name}</span>)}
      {list('mcpServers', (x) =>
        acts.openServer ? (
          <button type="button" className="lnk" key={x.name} data-tip="Open in MCP servers" onClick={() => acts.openServer?.(x.name)}>
            {x.name}
          </button>
        ) : (
          <span key={x.name}>{x.name}</span>
        )
      )}
      {list(
        'hooks',
        (x, i) => <code key={i}>{x.detail ? `${x.name} · ${x.detail}` : x.name}</code>,
        held(p) && <span className="q">not running</span>
      )}
      {list('apps', (x) => (
        <span key={x.name}>
          {x.name}
          {x.signInUrl && (
            <span className="q">
              <FactDot />
              needs a sign-in
            </span>
          )}
        </span>
      ))}
      {list('agents', (x) => <span key={x.name}>{x.name}</span>)}
      {also.length > 0 && (
        <DetailRow label="Also">
          {also.map((c) => (
            <span className="ro" key={c.kind}>
              {plural(c.n, c.kind)}
            </span>
          ))}
        </DetailRow>
      )}
    </div>
  )
}

export function PluginRow({ p, opened, onOpen, changed, marked, error, acts }: RowProps) {
  const name = p.name
  return (
    <div className={`plg${opened ? ' plg-ex' : ''}${p.enabled ? '' : ' plg-dim'}${marked ? ' plg-landed' : ''}`} data-id={p.id}>
      <button type="button" className="plg-open" aria-expanded={opened} onClick={onOpen}>
        <svg className="plg-cv" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M3.5 2 6.5 5l-3 3" />
        </svg>
        <span className="plg-l1">
          <span className="plg-nm">{name}</span>
          {!p.enabled && <span className="plg-st">Off</span>}
          {changed && (
            <span className="plg-tag" data-tip={CHANGED_TIP}>
              new sessions
            </span>
          )}
        </span>
        <span className="plg-brings">
          <Facts text={bringsLine(p)} />
        </span>
      </button>
      <span className="plg-acts">
        <button
          type="button"
          role="switch"
          aria-checked={p.enabled}
          aria-label={`${name} ${p.enabled ? 'on' : 'off'}. A change reaches new sessions.`}
          className={`setting-toggle${p.enabled ? ' on' : ''}`}
          onClick={() => acts.setEnabled(!p.enabled)}
        >
          <i />
        </button>
        <button type="button" className="mcp-icon-btn" data-tip="Uninstall" aria-label={`Uninstall ${name}`} onClick={acts.uninstall}>
          <Trash />
        </button>
      </span>
      <Notes p={p} error={error} acts={acts} />
      {opened && <Detail p={p} acts={acts} />}
    </div>
  )
}
