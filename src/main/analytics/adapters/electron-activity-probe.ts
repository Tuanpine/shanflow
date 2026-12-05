// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BrowserWindow, powerMonitor } from 'electron'
import type { ActivityProbe } from '../../ports'
import { ANALYTICS_POLICY } from '../usage-policy'

export const electronActivityProbe: ActivityProbe = {
  isActive: () => BrowserWindow.getFocusedWindow() !== null && powerMonitor.getSystemIdleTime() < ANALYTICS_POLICY.idleLimitSec
}
