// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { runEvents } from './turn-run-events'
import { terminalEvents } from './turn-terminal-events'
import { usageEvents } from './turn-usage-events'
import { compactionEvents } from './turn-compaction-events'
import { gateEvents } from './turn-gate-events'

export const turnEvents = {
  ...runEvents,
  ...terminalEvents,
  ...usageEvents,
  ...compactionEvents,
  ...gateEvents
}
