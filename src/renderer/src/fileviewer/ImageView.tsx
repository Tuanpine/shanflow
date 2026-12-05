// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FileContent } from '@shared/protocol'
import { trace } from '../components/lib/trace'
import { Facts } from '../components/lib/FactDot'
import { formatBytes } from './bytes'
import type { ImageZoom } from './useImageZoom'

const log = trace('fileviewer')
const COPIED_MS = 1200

function dataUrlBytes(url: string): number {
  const b64 = url.slice(url.indexOf(',') + 1)
  return Math.floor((b64.length * 3) / 4) - (b64.endsWith('==') ? 2 : b64.endsWith('=') ? 1 : 0)
}

export function useCopyImage(content: FileContent): { copied: boolean; copy: () => void } {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const copy = (): void => {
    const url = content.dataUrl
    if (!url) return
    void window.api.copyImage(url).then(() => {
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), COPIED_MS)
    })
  }
  return { copied, copy }
}

export function captionOf(content: FileContent, zoom: ImageZoom): string {
  if (!zoom.size) return '\u00a0'
  const bytes = content.size ?? (content.dataUrl ? dataUrlBytes(content.dataUrl) : undefined)
  return `${zoom.size.w} × ${zoom.size.h} · ${formatBytes(bytes)} · ${Math.round(zoom.scale * 100)}%`
}

export function ImageView({
  content,
  zoom,
  tools = false
}: {
  content: FileContent
  zoom: ImageZoom
  tools?: boolean | undefined
}): React.JSX.Element {
  const paneRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    log('image-render', { path: content.path })
  }, [content.path])

  useLayoutEffect(() => {
    const pane = paneRef.current!
    const onWheel = (e: WheelEvent): void => {
      if (!e.ctrlKey && !e.metaKey) return
      e.preventDefault()
      zoom.zoomTo(zoom.scale * Math.exp(-e.deltaY * 0.01), { x: e.clientX, y: e.clientY })
    }
    pane.addEventListener('wheel', onWheel, { passive: false })
    return () => pane.removeEventListener('wheel', onWheel)
  }, [zoom])

  const { size, scale } = zoom
  return (
    <div ref={paneRef} className="fv-pane show fv-pic">
      {tools && <ImageBar content={content} zoom={zoom} />}
      <img
        ref={zoom.imgRef}
        src={content.dataUrl}
        alt={content.path}
        onLoad={zoom.measure}
        style={size ? { width: size.w * scale, height: size.h * scale } : { visibility: 'hidden', width: 0, height: 0 }}
      />
      <div className="fv-pic-cap">
        <Facts text={captionOf(content, zoom)} />
      </div>
    </div>
  )
}

function ImageBar({ content, zoom }: { content: FileContent; zoom: ImageZoom }): React.JSX.Element {
  const { copied, copy } = useCopyImage(content)
  return (
    <div className="fv-imgbar">
      <button type="button" data-tip="Copy image" onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
      {!(zoom.atFit && zoom.fitsAtFull) && (
        <button
          type="button"
          aria-pressed={!zoom.atFit}
          data-tip={zoom.atFit ? 'Actual size' : undefined}
          onClick={() => {
            log('image-mode', { path: content.path, mode: zoom.atFit ? 'actual' : 'fit' })
            zoom.toggle()
          }}
        >
          {zoom.atFit ? '100%' : 'Fit'}
        </button>
      )}
    </div>
  )
}
