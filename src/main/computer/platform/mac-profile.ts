// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { spawn } from 'child_process'
import { desktopCapturer, shell, systemPreferences } from 'electron'
import type { ComputerPermission } from '@shared/protocol'
import type { DesktopProfile } from './desktop-profile'
import { macKeyStroke } from './mac-keys'
import { MAC_HELPER_SCRIPT } from './mac-script'

const PANES: Record<ComputerPermission, string> = {
  accessibility: 'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility',
  screen: 'x-apple.systempreferences:com.apple.preference.security?Privacy_ScreenCapture'
}

const askFirst: Record<ComputerPermission, () => Promise<unknown>> = {
  accessibility: async () => systemPreferences.isTrustedAccessibilityClient(true),
  screen: () => desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 1, height: 1 } }).catch(() => [])
}

export const macProfile: DesktopProfile = {
  platform: 'darwin',
  spawnHelper: () => spawn('/usr/bin/osascript', ['-l', 'JavaScript', '-e', MAC_HELPER_SCRIPT], { stdio: 'pipe' }),
  keyStroke: macKeyStroke,
  unitsPerBound: () => 1,
  missingPermissions: () => {
    const missing: ComputerPermission[] = []
    if (!systemPreferences.isTrustedAccessibilityClient(false)) missing.push('accessibility')
    if (systemPreferences.getMediaAccessStatus('screen') !== 'granted') missing.push('screen')
    return missing
  },
  openPermissionPane: async (permission) => {
    await askFirst[permission]()
    await shell.openExternal(PANES[permission])
  }
}
