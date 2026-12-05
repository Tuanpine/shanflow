// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Point } from '../../ports'
import type { CaptureRect } from '../guest-driver'

export interface Viewport {
  navSeq: number
  cssW: number
  cssH: number
  scrollX: number
  scrollY: number
  zoom: number
}

export interface Frame extends Viewport {
  imgW: number
  imgH: number
}

export interface LayoutMetrics {
  cssVisualViewport: { clientWidth: number; clientHeight: number; pageX: number; pageY: number; zoom?: number }
}

const SCROLL_SLACK = 1

export function viewportOf(metrics: LayoutMetrics, navSeq: number): Viewport {
  const v = metrics.cssVisualViewport
  return { navSeq, cssW: v.clientWidth, cssH: v.clientHeight, scrollX: v.pageX, scrollY: v.pageY, zoom: v.zoom ?? 1 }
}

export function frameHolds(frame: Frame | undefined, now: Viewport): frame is Frame {
  return (
    frame !== undefined &&
    frame.navSeq === now.navSeq &&
    frame.cssW === now.cssW &&
    frame.cssH === now.cssH &&
    frame.zoom === now.zoom &&
    Math.abs(frame.scrollX - now.scrollX) <= SCROLL_SLACK &&
    Math.abs(frame.scrollY - now.scrollY) <= SCROLL_SLACK
  )
}

export function toCss(frame: Frame, [x, y]: Point): Point {
  return [(x * frame.cssW) / frame.imgW, (y * frame.cssH) / frame.imgH]
}

export function regionToCss(frame: Frame, [x0, y0, x1, y1]: [number, number, number, number]): CaptureRect {
  const [left, top] = toCss(frame, [Math.min(x0, x1), Math.min(y0, y1)])
  const [right, bottom] = toCss(frame, [Math.max(x0, x1), Math.max(y0, y1)])
  return { x: Math.round(left), y: Math.round(top), width: Math.round(right - left), height: Math.round(bottom - top) }
}

export function regionToDip(frame: Frame, region: [number, number, number, number]): CaptureRect {
  return regionToCss({ ...frame, cssW: frame.cssW * frame.zoom, cssH: frame.cssH * frame.zoom }, region)
}

export function centreOf(v: Viewport): Point {
  return [v.cssW / 2, v.cssH / 2]
}
