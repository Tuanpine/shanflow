// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BrowserWindow, Notification } from 'electron'
import type { TurnNotices } from '../ports'

const notices = new Set<Notification>()

export function electronTurnNotices(open: (sessionId: string) => void): TurnNotices {
  return {
    inFront: () => process.env.E2E_HEADLESS === '1' || !!BrowserWindow.getFocusedWindow(),
    show: (notice, sessionId) => {
      if (!Notification.isSupported()) return
      const n = new Notification(notice)
      notices.add(n)
      n.on('click', () => {
        notices.delete(n)
        open(sessionId)
      })
      n.show()
    }
  }
}
