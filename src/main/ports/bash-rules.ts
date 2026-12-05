// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface BashRules {
  forProject(projectPath: string): Promise<{ allow: string[]; deny: string[]; ask: string[] }>
}
