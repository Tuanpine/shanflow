// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface BrowserJars {
  copyCookies(fromPartition: string, toPartition: string): Promise<void>
  clear(partition: string): Promise<void>
  exists(partition: string): boolean
}

export interface KeepCookies {
  keeps(projectPath: string): boolean
  save(projectPath: string, on: boolean): void
}
