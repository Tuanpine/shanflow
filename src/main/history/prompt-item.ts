// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { statSync } from 'fs'
import { basename } from 'path'
import type { HistoryItem } from '@shared/protocol'
import type { ClassifiedUserFrame } from '../transcript'
import type { TranscriptFrame } from './transcript-frame'

function namedSizes(paths: string[]): Record<string, number> | undefined {
  const out: Record<string, number> = {}
  for (const p of paths) {
    try {
      out[basename(p)] = statSync(p).size
    } catch {
    }
  }
  return Object.keys(out).length ? out : undefined
}

export const promptId = (obj: TranscriptFrame): string => obj.attachment?.source_uuid ?? String(obj.uuid)

type UserItem = Extract<HistoryItem, { kind: 'user' }>

export function promptItem(frame: ClassifiedUserFrame, at: number | undefined, id: string): UserItem {
  const item: UserItem = { kind: 'user', id, text: frame.text, ...(at !== undefined ? { at } : {}) }
  if (frame.images.length) item.images = frame.images
  if (frame.attachedFiles.length) item.attachedFiles = frame.attachedFiles
  const sizes = namedSizes(frame.namedPaths ?? [])
  if (sizes) item.pastedSizes = sizes
  if (frame.terminalOutput) item.terminalOutput = frame.terminalOutput
  if (frame.from) item.from = frame.from
  if (frame.title) item.title = frame.title
  if (frame.needsResponse !== undefined) item.needsResponse = frame.needsResponse
  if (frame.nest) item.nest = frame.nest
  return item
}
