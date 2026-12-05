// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import type { FileContent } from '@shared/protocol'
import { sanitizeSvg } from './sanitize'
import { formatBytes } from './bytes'
import { Facts } from '../components/lib/FactDot'

export function SvgView({ content }: { content: FileContent }): React.JSX.Element {
  const { html, dim } = useMemo(() => {
    const src = content.text ?? ''
    const vb = /viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([-\d.]+)[\s,]+([-\d.]+)\s*["']/i.exec(
      src
    )
    const facts = [
      vb && `${vb[1]} × ${vb[2]} viewBox`,
      formatBytes(content.size),
      'renders at any size'
    ]
    return { html: sanitizeSvg(src), dim: facts.filter(Boolean).join(' · ') }
  }, [content.text, content.size])
  return (
    <div className="fv-pane show fv-image fv-svg">
      <div className="fv-svg-art">
        <div className="fv-svg-stage" dangerouslySetInnerHTML={{ __html: html }} />
        <span className="fv-svg-dim">
          <Facts text={dim} />
        </span>
      </div>
    </div>
  )
}
