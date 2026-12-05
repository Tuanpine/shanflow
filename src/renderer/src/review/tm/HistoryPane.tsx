// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { TimelinePoint } from './contract'
import type { TimelineScope } from './timelineScope'
import type { TransportSpeed } from './transport'
import { HistorySpine } from './HistorySpine'
import { TmDockHead } from './TmDockHead'
import { TransportStrip } from './TransportStrip'

export interface HistoryTransport {
  playing: boolean
  speed: TransportSpeed
  live: boolean
  onStep: (delta: -1 | 1) => void
  onPlayPause: () => void
  onSpeed: (speed: TransportSpeed) => void
  onLive: () => void
}

export function HistoryPane({
  allPoints,
  points,
  selIdx,
  scope,
  transport,
  shownPath,
  onSelect,
  onFile,
  onSummarize,
  onScope,
  onExit,
  blank
}: {
  allPoints: TimelinePoint[]
  points: TimelinePoint[]
  selIdx: number
  scope: TimelineScope
  transport: HistoryTransport
  shownPath: string | null
  onSelect: (index: number) => void
  onFile: (path: string) => void
  onSummarize: (pointId: string) => void
  onScope: (scope: TimelineScope) => void
  onExit: () => void
  blank?: React.ReactNode
}) {
  return (
    <aside className="rev-files tm-points" tabIndex={-1}>
      <TmDockHead
        allPoints={allPoints}
        count={points.length}
        scope={scope}
        onScope={onScope}
        onExit={onExit}
      />
      {blank ?? (
        <>
          <HistorySpine
            points={points}
            selIdx={selIdx}
            scope={scope}
            shownPath={shownPath}
            onSelect={onSelect}
            onFile={onFile}
            onSummarize={onSummarize}
          />
          <div className="tm-foot">
            <TransportStrip
              count={points.length}
              sel={selIdx}
              playing={transport.playing}
              speed={transport.speed}
              live={transport.live}
              onStep={transport.onStep}
              onPlayPause={transport.onPlayPause}
              onSpeed={transport.onSpeed}
              onLive={transport.onLive}
            />
          </div>
        </>
      )}
    </aside>
  )
}
