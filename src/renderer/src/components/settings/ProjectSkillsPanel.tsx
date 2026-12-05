// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useState } from 'react'
import type { Project, SkillDoctorFacts } from '@shared/protocol'
import { useStore } from '../../store'
import type { SkillInfo } from '../../store/types'
import { trace } from '../lib/trace'
import { doctorLine, pluginSkills, projectSkillSet, skillUse, skillsOf, skillsPatch, tierState, type SkillTierState } from '../../store/skills'
import { changedSinceOpen, pluginKey, rosterOf } from '../../store/slices/plugins'
import { CHANGED_TIP } from '../plugins/plugin-copy'
import { usePluginRead } from '../plugins/usePluginRoster'
import { InfoDot, ResetLink, Seg, SideLbl, Switch } from './controls'
import { FilterField } from '../lib/FilterField'
import { onFilterEscape } from '../lib/overlay/escape'
import { matchingSkills } from './skill-filter'
import { EngLbl, useShowEngines } from './engine-controls'
import { Facts } from '../lib/FactDot'

const log = trace('settings')

const TEACH =
  'Scope this project’s sessions to the skills their work needs — trims skill-listing tokens and ' +
  'tool-choice noise. A filter, not a sandbox: the skill files stay readable either way. Sessions ' +
  'can still pick their own set. Changes apply from the next send, which re-writes that turn cold.'

export function ProjectSkillsPanel({ project }: { project: Project }) {
  const onDisk = useStore((s) => s.skills[project.id])
  const loadSkills = useStore((s) => s.loadSkills)
  const setProjectSetting = useStore((s) => s.setProjectSetting)
  const showEngines = useShowEngines()
  const plugins = rosterOf(usePluginRead('claude', project.id))
  const changes = useStore((s) => s.pluginChanges)
  const openPlugins = useStore((s) => s.openPlugins)
  const skills = onDisk && [...onDisk, ...pluginSkills(plugins)]

  useEffect(() => {
    if (!onDisk) loadSkills(project.id)
  }, [project.id, onDisk, loadSkills])

  const sessionId = useStore((s) => (s.sessions.find((x) => x.id === s.activeId)?.projectId === project.id ? s.activeId : null))
  const [doctor, setDoctor] = useState<SkillDoctorFacts | null>(null)
  const [query, setQuery] = useState('')
  useEffect(() => {
    let live = true
    void window.api.readSkillDoctor(sessionId).then((d) => live && setDoctor(d))
    return () => {
      live = false
    }
  }, [sessionId])

  const all = (skills ?? []).map((s) => s.name)

  const pluginNames = [...new Set((skills ?? []).flatMap((s) => (s.plugin ? [s.plugin] : [])))]
  const idOf = (name: string): string => (plugins?.marketplaces ?? []).flatMap((m) => m.plugins).find((p) => p.name === name)?.id ?? name
  const pluginHeading = (name: string): React.ReactNode => (
    <>
      Plugin —{' '}
      <button type="button" className="plug-lnk" data-tip="Open in Plugins" onClick={() => openPlugins({ engine: 'claude', focus: idOf(name), back: 'skillsproj' })}>
        {name} ↗
      </button>
    </>
  )
  const pluginTag = (name: string): React.ReactNode =>
    changedSinceOpen(changes[pluginKey('claude', idOf(name))]) && (
      <span className="plg-tag" data-tip={CHANGED_TIP}>
        new sessions
      </span>
    )
  const value = skillsOf(project.settings)
  const active = projectSkillSet(project.settings, all)
  const state = tierState(value)

  const setTier = (next: SkillTierState): void => {
    const v = next === 'inherit' ? null : next === 'none' ? [] : [...all]
    log('write', { scope: 'project', key: 'skillTier', value: next })
    setProjectSetting(project.id, skillsPatch(v))
  }

  const toggle = (name: string): void => {
    const base = value ?? [...active]
    const next = base.includes(name) ? base.filter((n) => n !== name) : [...base, name]
    log('write', { scope: 'project', key: 'skillToggle', name, on: !base.includes(name), count: next.length })
    setProjectSetting(project.id, skillsPatch(next))
  }

  const group = (label: React.ReactNode, heading: string, list: SkillInfo[], tag?: React.ReactNode): React.JSX.Element | null => {
    const shown = matchingSkills(list, heading, query)
    if (shown.length === 0) return null
    const on = list.filter((s) => active.has(s.name)).length
    const count =
      state === 'inherit' ? ' · all on' : state === 'none' ? ' · all off' : ` · ${on} of ${list.length} on`
    return (
      <>
        <SideLbl>
          {label}
          <span className="sk-count">
            <Facts text={count} />
          </span>
          {tag}
        </SideLbl>
        {shown.map((s) => {
          const isOn = state === 'inherit' ? true : state === 'none' ? false : active.has(s.name)
          const use = doctor ? skillUse(doctor.usage, s.name) : undefined
          const tokens = doctor?.listingTokens?.[s.name]
          return (
            <div className="set-row skill-row" key={s.name}>
              <div className="info">
                <b>{s.plugin ? s.name.slice(s.plugin.length + 1) : s.name}</b>
                {doctor && (
                  <span className={`sk-use${!use?.usageCount && tokens ? ' unused' : ''}`}>
                    <Facts text={doctorLine(use, tokens)} />
                  </span>
                )}
              </div>
              <div className="ctl">
                {state === 'pick' ? (
                  <Switch ariaLabel={s.name} on={isOn} onChange={() => toggle(s.name)} />
                ) : (
                  <span className="sk-state">{isOn ? 'On' : 'Off'}</span>
                )}
              </div>
            </div>
          )
        })}
      </>
    )
  }

  const list = skills ?? []
  const groups = [
    ['project', group('Project — .claude/skills', 'Project — .claude/skills', list.filter((s) => s.scope === 'project'))],
    ['personal', group('Personal — ~/.claude/skills', 'Personal — ~/.claude/skills', list.filter((s) => s.scope === 'user'))],
    ...pluginNames.map((name) => [
      `plugin ${name}`,
      group(pluginHeading(name), `Plugin — ${name}`, list.filter((s) => s.plugin === name), pluginTag(name))
    ])
  ].flatMap(([key, el]) => (el ? [<Fragment key={key as string}>{el}</Fragment>] : []))

  return (
    <>
      {showEngines && <EngLbl engine="claude" text="Claude sessions" />}
      <div className={`set-row sk-focus${state !== 'inherit' ? ' over' : ''}`} data-teach={TEACH}>
        <div className="info">
          <span className="lbl-row">
            <b>Skill focus</b>
            <InfoDot teach={TEACH} />
          </span>
          <span>which skills sessions here start with</span>
        </div>
        <div className={`ctl${state !== 'inherit' ? ' overridden' : ''}`}>
          <Seg<SkillTierState>
            ariaLabel="Skill focus"
            options={[
              { value: 'inherit', label: 'Inherit — App (all)' },
              { value: 'pick', label: 'Pick' },
              { value: 'none', label: 'None' }
            ]}
            value={state}
            onChange={setTier}
          />
          {state !== 'inherit' && (
            <ResetLink label="reset to inherit — App (all)" onClick={() => setTier('inherit')} />
          )}
        </div>
      </div>

      {skills && all.length === 0 ? (
        <div className="set-row cfg-row">
          <div className="info">
            <b>No skills discovered yet</b>
            <span>
              project skills live in .claude/skills/&lt;name&gt;/SKILL.md, user skills in
              ~/.claude/skills
            </span>
          </div>
          <div className="ctl" />
        </div>
      ) : (
        <>
          <FilterField
            icon
            className="sk-search"
            onClear={() => setQuery('')}
            clearTitle="Clear"
            placeholder="Filter skills"
            aria-label="Filter skills"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onFilterEscape(query, () => setQuery(''))}
          />
          {groups.length ? groups : query.trim() && <p className="sc-empty">No skills match “{query.trim()}”</p>}
        </>
      )}
    </>
  )
}
