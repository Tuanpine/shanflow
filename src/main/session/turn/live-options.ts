// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session, SessionOptions } from '@shared/protocol'
import type { PushPromptParams } from '../../ports'

export function liveOptions(
  o: SessionOptions,
  session: Pick<Session, 'extraDirs'>
): Pick<PushPromptParams, 'model' | 'permissionMode' | 'thinking' | 'outputStyle' | 'fastMode' | 'extraDirs'> {
  return {
    model: o.model,
    permissionMode: o.permissionMode,
    thinking: o.thinking,
    outputStyle: o.outputStyle ?? null,
    fastMode: o.fastMode ?? false,
    extraDirs: session.extraDirs ?? []
  }
}
