// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useState } from 'react'
import type { UsageModelRollup, UsageType, UsageTypeRollup } from '@shared/protocol'
import { DimTable, type DimRow } from './DimTable'
import { RowMark } from './EngineSeg'

type Dim = 'model' | 'type'

const TYPE_LABEL: Record<UsageType, string> = {
  main: 'Main thread',
  nested: 'Nested sessions',
  scheduled: 'Scheduled runs'
}

function modelRows(byModel: UsageModelRollup[], marks: boolean): DimRow[] {
  return byModel.map((m) => ({
    ...m,
    key: `${m.engine}:${m.model}`,
    name: marks ? (
      <span className="mdl">
        <RowMark engine={m.engine} />
        {m.model}
      </span>
    ) : (
      m.model
    )
  }))
}

function typeRows(byType: UsageTypeRollup[]): DimRow[] {
  return byType.filter((t) => t.tokens > 0).map((t) => ({ ...t, key: t.type, name: TYPE_LABEL[t.type] }))
}

function DimSeg({ dim, onPick }: { dim: Dim; onPick: (d: Dim) => void }): React.JSX.Element {
  return (
    <div className="seg" role="group" aria-label="Group by">
      {(['model', 'type'] as const).map((d) => (
        <button key={d} className={d === dim ? 'on' : ''} aria-pressed={d === dim} onClick={() => onPick(d)}>
          {d === 'model' ? 'Model' : 'Type'}
        </button>
      ))}
    </div>
  )
}

export function ConcentrateCard({
  byModel,
  byType,
  warm,
  marks
}: {
  byModel: UsageModelRollup[]
  byType: UsageTypeRollup[]
  warm: boolean
  marks: boolean
}): React.JSX.Element {
  const [dim, setDim] = useState<Dim>('model')
  return (
    <div className="card">
      <div className="card-top">
        <span className="lbl">Where tokens concentrate</span>
        <DimSeg dim={dim} onPick={setDim} />
      </div>
      {dim === 'model' ? (
        <DimTable head="Model" rows={modelRows(byModel, marks)} warm={warm} />
      ) : (
        <DimTable head="Type" rows={typeRows(byType)} warm={warm} />
      )}
    </div>
  )
}
