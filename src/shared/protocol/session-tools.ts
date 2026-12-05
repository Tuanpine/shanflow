// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface SkillUse {
  usageCount: number
  lastUsedAt: number
}

export interface SkillDoctorFacts {
  usage: Record<string, SkillUse>
  listingTokens: Record<string, number> | null
}

export interface SessionToolsApi {
  addSessionDir(sessionId: string, path?: string): Promise<string[] | null>
  removeSessionDir(sessionId: string, dir: string): Promise<string[]>
  pickFolder(): Promise<string | null>
  exportSession(sessionId: string): Promise<string | null>
  listOutputStyles(sessionId: string): Promise<string[]>
  readSkillDoctor(sessionId: string | null): Promise<SkillDoctorFacts>
}
