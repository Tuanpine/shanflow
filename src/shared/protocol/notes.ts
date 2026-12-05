// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BaseEvent } from './domain'

export interface MemoryNoteEntry {
  path: string
  scope: 'personal' | 'team' | 'organization'
}

export interface MemoryNote {
  kind: 'memory'
  mode: 'select' | 'synthesize'
  entries: MemoryNoteEntry[]
  synthesized?: string
}

export interface InfoNote {
  kind: 'info'
  level: 'info' | 'notice' | 'suggestion' | 'warning'
  text: string
  preventContinuation?: boolean
}

export interface HookNote {
  kind: 'hook'
  hookId: string
  event?: string
  command?: string
  phase: 'started' | 'progress' | 'done'
  outcome?: 'ok' | 'blocked' | 'failed'
  text?: string
}

export interface PluginNote {
  kind: 'plugin'
  status: 'started' | 'installed' | 'failed' | 'completed'
  name?: string
  error?: string
}

export interface CommandOutputNote {
  kind: 'command-output'
  content: string
}

export interface ModelFallbackNote {
  kind: 'model-fallback'
  from: string
  to: string
}

export interface ModelRefusalNote {
  kind: 'model-refusal'
}

export interface NotificationNote {
  kind: 'notification'
  text: string
  priority: 'low' | 'medium'
}

export type SysNote =
  | MemoryNote
  | InfoNote
  | HookNote
  | PluginNote
  | CommandOutputNote
  | ModelFallbackNote
  | ModelRefusalNote
  | NotificationNote

export type IdentifiedNote = SysNote & { id: string }

export type HookNotePatch = Partial<Pick<HookNote, 'phase' | 'outcome' | 'text'>>

export type NoteEvent =
  | (BaseEvent & { type: 'note.added'; note: IdentifiedNote })
  | (BaseEvent & { type: 'note.updated'; noteId: string; patch: HookNotePatch })
  | (BaseEvent & {
      type: 'app.notice'
      key: string
      text: string
      priority: 'low' | 'medium' | 'high' | 'immediate'
      timeoutMs?: number
    })
