// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { memo, useMemo, useState } from 'react'
import DOMPurify, { type RemovedElement, type RemovedAttribute } from 'dompurify'
import { buildSandboxedSrcDoc } from '../../lib/sandboxedSrcDoc'

const PAPER_BASELINE =
  '<style>' +
  'html,body{margin:0}' +
  'body{padding:26px 30px;background:#fbfaf6;color:#22272e;' +
  "font:14px/1.6 system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;" +
  '-webkit-font-smoothing:antialiased}' +
  'h1,h2,h3{color:#1a1f26;line-height:1.25;margin:0 0 .5em}' +
  'p{margin:0 0 1em;line-height:1.6}a{color:#2f6395}' +
  'code,pre{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}' +
  'img{max-width:100%;height:auto}' +
  'table{border-collapse:collapse}td,th{border:1px solid #d5d7da;padding:4px 8px}' +
  'body>*:last-child{margin-bottom:0}' +
  '</style>'

export interface SpecimenDoc {
  srcDoc: string
  sandbox: string
  strippedActive: boolean
  failed: boolean
}

function activeContentStripped(removed: Array<RemovedElement | RemovedAttribute>): boolean {
  return removed.some((r) => {
    if ('element' in r) return r.element.nodeName?.toUpperCase() === 'SCRIPT'
    return !!r.attribute && /^on/i.test(r.attribute.name)
  })
}

export function sanitizeSpecimen(html: string): SpecimenDoc {
  const fallback = (): SpecimenDoc => ({ srcDoc: '', sandbox: '', strippedActive: false, failed: true })
  if (!DOMPurify.isSupported) return fallback()
  let clean: string
  try {
    clean = DOMPurify.sanitize(html, { ADD_TAGS: ['style'], FORCE_BODY: true })
  } catch {
    return fallback()
  }
  const strippedActive = activeContentStripped(DOMPurify.removed)
  if (html.trim() && !clean.trim()) return { ...fallback(), strippedActive }
  const doc = buildSandboxedSrcDoc(PAPER_BASELINE + clean, { scripts: false })
  return { ...doc, strippedActive, failed: false }
}

const GLYPH = '</>'

export const HtmlSpecimen = memo(function HtmlSpecimen({
  html,
  source
}: {
  html: string
  source: React.ReactNode
}) {
  const doc = useMemo(() => sanitizeSpecimen(html), [html])
  const [showSource, setShowSource] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const sourced = showSource || doc.failed

  return (
    <div className={`html-specimen${expanded ? ' expanded' : ''}${sourced ? ' sourced' : ''}`}>
      <div className="hs-strip">
        <span className="hs-glyph">{GLYPH}</span>
        <span className="hs-label">Rendered HTML</span>
        <span className="hs-spacer" />
        {!doc.failed && (
          <button
            type="button"
            className={`hs-btn${sourced ? ' on' : ''}`}
            data-tip="No scripts, no network"
            onClick={() => setShowSource((v) => !v)}
          >
            {sourced ? 'Rendered' : <><span className="hs-k">{GLYPH}</span> Source</>}
          </button>
        )}
        <button type="button" className="hs-btn" onClick={() => setExpanded((v) => !v)}>
          {expanded ? 'Collapse ⌃' : 'Expand ⌄'}
        </button>
      </div>
      {doc.failed && (
        <p className="hs-note">Couldn’t render this as HTML — showing the source instead.</p>
      )}
      {!sourced && doc.strippedActive && (
        <p className="hs-note">
          Rendered without scripts — this HTML included code we don’t run. View source for the
          full markup.
        </p>
      )}
      <div className="hs-mat">
        {sourced ? (
          <div className="hs-source">{source}</div>
        ) : (
          <div className="hs-stage">
            <iframe
              className="hs-frame"
              title="Rendered HTML"
              srcDoc={doc.srcDoc}
              sandbox={doc.sandbox}
            />
            <div className="hs-seat" aria-hidden />
            {!expanded && <div className="hs-fade" aria-hidden />}
          </div>
        )}
      </div>
    </div>
  )
})
