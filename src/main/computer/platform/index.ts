// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ComputerDesktop } from '../../ports/computer'
import type { DesktopProfile } from './desktop-profile'
import { HelperRpc } from './helper-rpc'
import { macProfile } from './mac-profile'
import { NativeDesktop } from './native-desktop'
import { PrimaryDisplayCapture } from './screen-capture'
import { winProfile } from './win-profile'

const PROFILES: Partial<Record<NodeJS.Platform, DesktopProfile>> = { darwin: macProfile, win32: winProfile }

export function createComputerDesktop(): ComputerDesktop | undefined {
  const profile = PROFILES[process.platform]
  if (!profile) return undefined
  return new NativeDesktop(profile, new HelperRpc(() => profile.spawnHelper()), new PrimaryDisplayCapture((d) => profile.unitsPerBound(d)))
}
