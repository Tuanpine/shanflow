// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect, useMemo } from 'react'
import { useStore } from '../../store'
import { HistoryBlank } from '../../review/tm/HistoryBlank'
import { HistoryPane } from '../../review/tm/HistoryPane'
import { shownFile } from '../../review/tm/PointFiles'
import { filterPoints } from '../../review/tm/timelineScope'
import { BASE_TICK_MS } from '../../review/tm/transport'
import { trace } from '../lib/trace'

const log = trace('tm')

export function HistoryMaster(): React.JSX.Element {
  const tmPoints = useStore((s) => s.tmPoints)
  const tmScope = useStore((s) => s.tmScope)
  const transport = useStore((s) => s.tmTransport)
  const tmDispatch = useStore((s) => s.tmDispatch)
  const setTmScope = useStore((s) => s.setTmScope)
  const leaveTm = useStore((s) => s.leaveTm)
  const openTmPoint = useStore((s) => s.openTmPoint)
  const openTmFile = useStore((s) => s.openTmFile)
  const tmFile = useStore((s) => s.tmFile)
  const besideReader = useStore((s) => s.reviewFull)
  const requestTmGloss = useStore((s) => s.requestTmGloss)

  const filtered = useMemo(() => filterPoints(tmPoints, tmScope), [tmPoints, tmScope])
  const open = filtered[transport.sel]
  const shownPath = besideReader && open ? shownFile(open, tmFile) : null

  useEffect(() => {
    if (!transport.playing) return
    const id = setInterval(() => tmDispatch({ type: 'tick' }), BASE_TICK_MS / transport.speed)
    return () => clearInterval(id)
  }, [transport.playing, transport.speed, tmDispatch])

  return (
    <HistoryPane
      allPoints={tmPoints}
      points={filtered}
      selIdx={transport.sel}
      scope={tmScope}
      transport={{
        playing: transport.playing,
        speed: transport.speed,
        live: transport.live,
        onStep: (delta) => {
          log('step', { dir: delta > 0 ? 'next' : 'prev' })
          tmDispatch({ type: 'step', delta })
        },
        onPlayPause: () => {
          log('playPause', { wasPlaying: transport.playing })
          tmDispatch({ type: 'playPause' })
        },
        onSpeed: (speed) => {
          log('speed', { speed })
          tmDispatch({ type: 'setSpeed', speed })
        },
        onLive: () => {
          log('goLive')
          tmDispatch({ type: 'goLive' })
        }
      }}
      shownPath={shownPath}
      onSelect={openTmPoint}
      onFile={openTmFile}
      onSummarize={requestTmGloss}
      onScope={setTmScope}
      onExit={leaveTm}
      blank={tmPoints.length === 0 ? <HistoryBlank /> : undefined}
    />
  )
}
