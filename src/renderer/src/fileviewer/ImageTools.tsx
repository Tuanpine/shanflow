// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { RefObject } from 'react'
import type { FileContent } from '@shared/protocol'
import { CopiedImage, CopyImage, Download, ZoomActual, ZoomFit } from '../components/icons'
import { trace } from '../components/lib/trace'
import { useCopyImage } from './ImageView'
import { baseName } from './FileBody'
import { diagramPng, downloadUrl } from './download'
import type { ImageZoom } from './useImageZoom'

const log = trace('fileviewer')

export function ImageTools({ content, zoom }: { content: FileContent; zoom: ImageZoom }): React.JSX.Element {
  const { copied, copy } = useCopyImage(content)
  const zoomName = zoom.atFit ? 'Actual size' : 'Fit'
  return (
    <>
      <button className="qv-ico" data-tip={copied ? 'Copied' : 'Copy image'} aria-label={copied ? 'Copied' : 'Copy image'} onClick={copy}>
        {copied ? <CopiedImage /> : <CopyImage />}
      </button>
      <DownloadButton onClick={() => content.dataUrl && downloadUrl(content.dataUrl, baseName(content.path))} />
      {!(zoom.atFit && zoom.fitsAtFull) && (
        <button
          className="qv-ico"
          data-tip={zoomName}
          aria-label={zoomName}
          onClick={() => {
            log('image-mode', { path: content.path, mode: zoom.atFit ? 'actual' : 'fit' })
            zoom.toggle()
          }}
        >
          {zoom.atFit ? <ZoomActual /> : <ZoomFit />}
        </button>
      )}
      <span className="qv-rule" aria-hidden="true" />
    </>
  )
}

function DownloadButton({ onClick }: { onClick: () => void }): React.JSX.Element {
  return (
    <button className="qv-ico" data-tip="Download" aria-label="Download" onClick={onClick}>
      <Download />
    </button>
  )
}

export function DiagramDownload({ bodyRef, path }: { bodyRef: RefObject<HTMLElement | null>; path: string }): React.JSX.Element {
  const save = async (): Promise<void> => {
    const svg = bodyRef.current?.querySelector<SVGSVGElement>('.mmd-scale > svg')
    if (!svg) return
    log('diagram-download', { path })
    downloadUrl(await diagramPng(svg), baseName(path).replace(/\.[^.]*$/, '') + '.png')
  }
  return <DownloadButton onClick={() => void save()} />
}

export function ZoomPill({ zoom }: { zoom: ImageZoom }): React.JSX.Element {
  return (
    <div className={zoom.pill ? 'fv-zoom-pill on' : 'fv-zoom-pill'} role="status" aria-live="polite">
      {zoom.size ? `${Math.round(zoom.scale * 100)}%` : ''}
    </div>
  )
}
