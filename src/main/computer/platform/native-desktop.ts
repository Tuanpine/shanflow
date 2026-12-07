// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ComputerAppWarning, ComputerPermission } from '@shared/protocol'
import type { ComputerDesktop, MouseButton, RunningApp, ScreenPoint, ScreenShot } from '../../ports/computer'
import { appWarning } from './app-warnings'
import type { DesktopProfile } from './desktop-profile'
import type { HelperRpc } from './helper-rpc'
import { parseKeyCombo, textParts } from './key-combo'
import type { ScreenSource } from './screen-capture'

const OPEN_APP_TIMEOUT_MS = 30_000
const TYPE_TIMEOUT_MS = 15_000
const TYPE_MS_PER_PART = 40
const NOT_AN_APP_NAME = /[/\\:]/

export class NativeDesktop implements ComputerDesktop {
  public readonly platform: 'darwin' | 'win32'

  public constructor(
    private readonly profile: DesktopProfile,
    private readonly helper: HelperRpc,
    private readonly screen: ScreenSource
  ) {
    this.platform = profile.platform
  }

  public missingPermissions(): ComputerPermission[] {
    return this.profile.missingPermissions()
  }

  public openPermissionPane(permission: ComputerPermission): Promise<void> {
    return this.profile.openPermissionPane(permission)
  }

  public warningOf(app: RunningApp): ComputerAppWarning | undefined {
    return appWarning(app)
  }

  public screenshot(): Promise<ScreenShot> {
    return this.screen.capture()
  }

  public apps(): Promise<RunningApp[]> {
    return this.helper.call<RunningApp[]>('apps')
  }

  public async openApp(nameOrId: string): Promise<RunningApp | undefined> {
    const query = nameOrId.trim()
    if (!query || NOT_AN_APP_NAME.test(query)) return undefined
    return (await this.helper.call<RunningApp | null>('openApp', { query }, OPEN_APP_TIMEOUT_MS)) ?? undefined
  }

  public async frontmost(): Promise<RunningApp | undefined> {
    return (await this.helper.call<RunningApp | null>('frontmost')) ?? undefined
  }

  public async appAt(point: ScreenPoint): Promise<RunningApp | undefined> {
    return (await this.helper.call<RunningApp | null>('appAt', this.screen.toScreen(point))) ?? undefined
  }

  public async click(point: ScreenPoint, button: MouseButton, count: 1 | 2 | 3): Promise<void> {
    await this.helper.call('click', { ...this.screen.toScreen(point), button, clicks: count })
  }

  public async move(point: ScreenPoint): Promise<void> {
    await this.helper.call('move', this.screen.toScreen(point))
  }

  public async drag(from: ScreenPoint, to: ScreenPoint): Promise<void> {
    await this.helper.call('drag', { from: this.screen.toScreen(from), to: this.screen.toScreen(to) })
  }

  public async scroll(point: ScreenPoint, dx: number, dy: number): Promise<void> {
    await this.helper.call('scroll', { ...this.screen.toScreen(point), dx: Math.trunc(dx), dy: Math.trunc(dy) })
  }

  public async type(text: string): Promise<void> {
    const parts = textParts(text)
    await this.helper.call('type', { parts }, TYPE_TIMEOUT_MS + parts.length * TYPE_MS_PER_PART)
  }

  public async key(combo: string): Promise<void> {
    await this.helper.call('key', this.profile.keyStroke(parseKeyCombo(combo)))
  }

  public close(): void {
    this.helper.close()
  }
}
