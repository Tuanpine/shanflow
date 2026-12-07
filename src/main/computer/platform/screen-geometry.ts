// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ScreenPoint } from '../../ports/computer'

export const MAX_SHOT_WIDTH = 1400

export interface Size {
  width: number
  height: number
}

export interface ShotGeometry {
  image: Size
  bounds: { x: number; y: number; width: number; height: number }
  unitsPerBound: number
}

export function fitWidth(size: Size, max = MAX_SHOT_WIDTH): Size {
  if (size.width <= max) return { width: Math.round(size.width), height: Math.round(size.height) }
  return { width: max, height: Math.round((size.height * max) / size.width) }
}

export function toScreen(point: ScreenPoint, g: ShotGeometry): ScreenPoint {
  const { width, height } = g.image
  if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height)
    throw new Error(`(${point.x}, ${point.y}) is outside the screenshot, which is ${width}×${height}`)
  const x = point.x * (g.bounds.width / width)
  const y = point.y * (g.bounds.height / height)
  return { x: Math.round((g.bounds.x + x) * g.unitsPerBound), y: Math.round((g.bounds.y + y) * g.unitsPerBound) }
}
