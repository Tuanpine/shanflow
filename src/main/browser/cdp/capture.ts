// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AppToolImage } from '../../ports'
import { raceSignal } from '../abort'
import { browserError } from '../errors'
import type { CaptureRect, CapturedImage, GuestHandle } from '../guest-driver'
import { regionToDip, viewportOf, type Frame, type LayoutMetrics, type Viewport } from './frames'
import type { Cdp } from './lease'

export interface Shot {
  image: AppToolImage
  width: number
  height: number
}

export async function currentViewport(cdp: Cdp, navSeq: number): Promise<Viewport> {
  return viewportOf(await cdp.send<LayoutMetrics>('Page.getLayoutMetrics'), navSeq)
}

export async function screenshot(
  handle: GuestHandle,
  cdp: Cdp,
  navSeq: number,
  signal: AbortSignal
): Promise<{ shot: Shot; frame: Frame }> {
  const shot = await grab(handle, undefined, signal)
  const viewport = await currentViewport(cdp, navSeq)
  return { shot, frame: { ...viewport, imgW: shot.width, imgH: shot.height } }
}

export function zoom(
  handle: GuestHandle,
  frame: Frame,
  region: [number, number, number, number],
  signal: AbortSignal
): Promise<Shot> {
  return grab(handle, regionToDip(frame, region), signal)
}

async function grab(handle: GuestHandle, rect: CaptureRect | undefined, signal: AbortSignal): Promise<Shot> {
  const image: CapturedImage | undefined = await raceSignal(handle.capture(rect), signal)
  if (!image) throw browserError.captureFailed()
  return { image: { data: image.jpeg, mimeType: 'image/jpeg' }, width: image.width, height: image.height }
}
