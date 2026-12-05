// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMermaidSvg } from '../../../fileviewer/Mermaid'
import { Check, Copy, ExpandArrows, PopOut } from '../../icons'
import { useCopyFeedback } from '../../lib/clipboard'
import { isCmdOrCtrl } from '../../lib/keyboard'
import { openDiagramWindow, useExpandDiagram } from './diagramOpen'
import { openTargetProps } from './openTarget'

function UndrawnDiagram({ source }: { source: React.ReactNode }) {
  return (
    <details className="md-mermaid-failed">
      <summary>Diagram couldn’t be drawn</summary>
      {source}
    </details>
  )
}

const openDrawn = (chart: string, expand: (chart: string) => void) => (e: { metaKey: boolean; ctrlKey: boolean }): void =>
  isCmdOrCtrl(e) ? openDiagramWindow(chart) : expand(chart)

function CopySource({ chart }: { chart: string }) {
  const { copied, copy } = useCopyFeedback(() => chart)
  return (
    <button
      type="button"
      className="mmd-act"
      data-tip="Copy source"
      aria-label={copied ? 'Copied' : 'Copy diagram source'}
      onClick={copy}
    >
      {copied ? <Check /> : <Copy />}
    </button>
  )
}

export function MermaidBlock({ chart, source }: { chart: string; source: React.ReactNode }) {
  const { svg, error } = useMermaidSvg(chart)
  const expand = useExpandDiagram()
  if (error) return <UndrawnDiagram source={source} />
  if (svg == null) return <>{source}</>
  const open = expand && openDrawn(chart, expand)
  return (
    <div className="md-mermaid mmd-frame">
      <div
        className={expand ? 'md-mermaid-svg zoom' : 'md-mermaid-svg'}
        {...(open ? openTargetProps('diagram', open) : {})}
        onClick={open ? (e) => window.getSelection()!.isCollapsed && open(e) : undefined}
      >
        <div dangerouslySetInnerHTML={{ __html: svg }} />
      </div>
      <div className="mmd-tools">
        {expand && (
          <button
            type="button"
            className="mmd-act"
            data-tip="Expand"
            aria-label="Expand diagram"
            onClick={() => expand(chart)}
          >
            <ExpandArrows />
          </button>
        )}
        <button
          type="button"
          className="mmd-act"
          data-tip="Open in window"
          aria-label="Open diagram in a window"
          onClick={() => openDiagramWindow(chart)}
        >
          <PopOut />
        </button>
        <CopySource chart={chart} />
      </div>
    </div>
  )
}
