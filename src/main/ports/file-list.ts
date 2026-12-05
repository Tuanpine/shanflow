// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DirEntry, FileRef, PaletteItem } from '@shared/protocol'

export interface FileListPort {
  listPalette(projectPath: string): PaletteItem[]
  searchFiles(projectPath: string, query: string): Promise<FileRef[]>
  listDir(projectPath: string, relDir: string): Promise<DirEntry[]>
  filterFiles(projectPath: string, query: string): Promise<string[]>
  skillNames(projectPath: string): Set<string>
  userSkills?(): PaletteItem[]
}
