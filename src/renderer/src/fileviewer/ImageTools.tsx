// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { FileContent } from '@shared/protocol'
import { CopiedImage, CopyImage, ZoomActual, ZoomFit } from '../components/icons'
import { trace } from '../components/lib/trace'
import { useCopyImage } from './ImageView'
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

export function ZoomPill({ zoom }: { zoom: ImageZoom }): React.JSX.Element {
  return (
    <div className={zoom.pill ? 'fv-zoom-pill on' : 'fv-zoom-pill'} role="status" aria-live="polite">
      {zoom.size ? `${Math.round(zoom.scale * 100)}%` : ''}
    </div>
  )
}
