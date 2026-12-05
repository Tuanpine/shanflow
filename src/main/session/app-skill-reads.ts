// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { homedir } from 'os'
import type { AgentEngine, EngineSkill, PaletteItem } from '@shared/protocol'
import type { Ports } from '../ports'

export class AppSkillReads {
  public constructor(private readonly ports: Pick<Ports, 'files' | 'enginePalette'>) {}

  public claudeUserSkills(): PaletteItem[] {
    return this.ports.files.userSkills?.() ?? []
  }

  public async engineSkills(engine: AgentEngine): Promise<EngineSkill[]> {
    const port = this.ports.enginePalette?.[engine]
    if (!port) return []
    return (await port.skills(homedir())).filter((s) => s.scope !== 'repo')
  }

  public setEngineSkillEnabled(engine: AgentEngine, path: string, enabled: boolean): Promise<void> {
    const port = this.ports.enginePalette?.[engine]
    if (!port) throw new Error('This engine reads its skills from disk')
    return port.setSkillEnabled(path, enabled)
  }
}
