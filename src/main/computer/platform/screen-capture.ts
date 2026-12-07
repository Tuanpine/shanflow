// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { desktopCapturer, screen, type Display } from 'electron'
import type { ScreenPoint, ScreenShot } from '../../ports/computer'
import { fitWidth, toScreen, type ShotGeometry } from './screen-geometry'

const JPEG_QUALITY = 80

export interface ScreenSource {
  capture(): Promise<ScreenShot>
  toScreen(point: ScreenPoint): ScreenPoint
}

export class PrimaryDisplayCapture implements ScreenSource {
  private last: ShotGeometry | undefined

  public constructor(private readonly unitsPerBound: (display: Display) => number) {}

  public async capture(): Promise<ScreenShot> {
    const display = screen.getPrimaryDisplay()
    const geometry = this.geometryOf(display)
    const sources = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: geometry.image })
    const source = sources.find((s) => s.display_id === String(display.id)) ?? sources[0]
    let image = source?.thumbnail
    if (!image || image.isEmpty()) throw new Error('The screen could not be captured')
    if (image.getSize().width > geometry.image.width) image = image.resize({ width: geometry.image.width, quality: 'good' })
    const { width, height } = image.getSize()
    this.last = { ...geometry, image: { width, height } }
    return { data: image.toJPEG(JPEG_QUALITY).toString('base64'), mimeType: 'image/jpeg', width, height }
  }

  public toScreen(point: ScreenPoint): ScreenPoint {
    return toScreen(point, this.last ?? this.geometryOf(screen.getPrimaryDisplay()))
  }

  private geometryOf(display: Display): ShotGeometry {
    const { bounds, scaleFactor } = display
    const image = fitWidth({ width: bounds.width * scaleFactor, height: bounds.height * scaleFactor })
    return { image, bounds, unitsPerBound: this.unitsPerBound(display) }
  }
}
