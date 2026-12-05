// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useRef, useState } from 'react'
import type { BrowserSavedSite, ClaudeLogin, Project } from '@shared/protocol'
import { useStore } from '../../store'
import { trace } from '../lib/trace'
import { chromeAbsentWhy } from '../mcp/mcp-list-copy'
import { ResetLink, SetEmpty, SettingRow, SideLbl, Switch } from './controls'
import { fmtSavedAt } from './ProjectPermissionsPanel'
import { FactDot } from '../lib/FactDot'

const api = window.api
const log = trace('settings')

const CHROME_LABEL = 'Use your Chrome'
const CHROME_TEACH =
  "The agent opens, reads and clicks pages in your own Chrome, signed in as you, through the Claude in Chrome extension. The extension's site permissions apply, not this app's. The Browser beside the thread stays."
const CHROME_CONSQ = 'Claude sessions · from the next turn'
const CHROME_NEEDS_SIGN_IN = 'Needs a claude.ai sign-in'
const CHROME_UNREAD = 'Couldn’t read the sign-in'

function ChromeRow({ project }: { project: Project }) {
  const setChrome = useStore((s) => s.setBrowserChrome)
  const [auth, setAuth] = useState<ClaudeLogin>()
  const on = project.browserChrome !== false
  const without = auth && auth !== 'unread' ? auth : undefined

  useEffect(() => {
    api.getClaudeAuth().then(setAuth, () => setAuth('unread'))
  }, [])

  return (
    <SettingRow
      label={CHROME_LABEL}
      teach={without ? chromeAbsentWhy(without) : CHROME_TEACH}
      consq={without ? CHROME_NEEDS_SIGN_IN : auth === 'unread' ? CHROME_UNREAD : CHROME_CONSQ}
    >
      <Switch
        on={on}
        disabled={!on && auth !== null}
        ariaLabel={CHROME_LABEL}
        onChange={(on) => {
          log('write', { scope: 'project', key: 'browserChrome', value: on })
          setChrome(project.id, on)
        }}
      />
    </SettingRow>
  )
}

const KEEP_TEACH =
  "Sign-ins and site data for this project's pages survive a restart. Logins that end when you quit still end. " +
  'Changing this reloads the open pages; turning it off signs them out.' +
  (api.platform === 'win32' ? ' A roaming Windows profile copies them to other computers.' : '')

const SITES_TEACH =
  'Sites saved from an earlier "Always allow". They apply to the whole project, in every session. Remove one and it asks again.'

export function BrowserSettingsPanel({ project }: { project: Project }) {
  const setKeepCookies = useStore((s) => s.setBrowserKeepCookies)
  const clearData = useStore((s) => s.clearBrowserData)
  const [sites, setSites] = useState<BrowserSavedSite[]>([])
  const [armed, setArmed] = useState(false)
  const shownProject = useRef(project.id)

  useEffect(() => {
    shownProject.current = project.id
    let cancelled = false
    api.browserSavedSites(project.id).then((r) => {
      if (!cancelled) setSites(r)
    })
    return () => {
      cancelled = true
    }
  }, [project.id])

  const forget = (host: string): void => {
    log('browserForgetSite', { projectId: project.id, host })
    const pid = project.id
    api.browserForgetSite(pid, host).then((r) => {
      if (shownProject.current === pid) setSites(r)
    })
  }

  return (
    <>
      <ChromeRow project={project} />

      <SettingRow label="Keep cookies" teach={KEEP_TEACH} consq="Stored unencrypted on this computer.">
        <Switch
          on={project.browserKeepCookies !== false}
          ariaLabel="Keep cookies"
          onChange={(on) => {
            log('write', { scope: 'project', key: 'browserKeepCookies', value: on })
            setKeepCookies(project.id, on)
          }}
        />
      </SettingRow>

      <SideLbl title={SITES_TEACH}>Allowed sites</SideLbl>

      {sites.length === 0 && <SetEmpty />}
      {sites.map((s) => (
        <div className="set-row cfg-row" key={s.host}>
          <div className="info">
            <b>{s.host}</b>
            <span>
              {s.savedFrom ? (
                <>
                  saved in <i>{s.savedFrom}</i>
                  <FactDot />
                  {fmtSavedAt(s.savedAt)}
                </>
              ) : (
                <>
                  saved
                  <FactDot />
                  {fmtSavedAt(s.savedAt)}
                </>
              )}
            </span>
          </div>
          <div className="ctl">
            <ResetLink label="remove" onClick={() => forget(s.host)} />
          </div>
        </div>
      ))}

      <div className="set-row danger-row">
        <div className="info">
          <b>Clear browsing data</b>
          <span>Allowed sites stay.</span>
        </div>
        <div className="ctl">
          <button
            type="button"
            className="btn danger"
            data-tip="Signs out of every site"
            onClick={() => {
              if (!armed) {
                setArmed(true)
                return
              }
              log('clearBrowserData', { projectId: project.id })
              setArmed(false)
              clearData(project.id)
            }}
          >
            {armed ? 'Click again to clear' : 'Clear…'}
          </button>
        </div>
      </div>
    </>
  )
}
