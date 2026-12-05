// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ChangeType, DiffLine, FileChange } from '@shared/protocol'
import type { TimelineGloss, TimelinePoint, TimelinePointDiff, TmApi, TimelinePush } from './contract'

type Tuple = [DiffLine['type'], number, number, string]
function lines(tuples: Tuple[]): DiffLine[] {
  return tuples.map(([type, oldNo, newNo, text]) => ({
    type,
    ...(oldNo ? { oldNo } : {}),
    ...(newNo ? { newNo } : {}),
    text
  }))
}

function fileMeta(path: string): { path: string; fileName: string; dir: string } {
  const i = path.lastIndexOf('/')
  return { path, fileName: i < 0 ? path : path.slice(i + 1), dir: i < 0 ? '' : path.slice(0, i + 1) }
}

const SESSIONS = {
  csv: { sessionId: 'fx-sess-csv', sessionName: 'Add CSV export' },
  pricing: { sessionId: 'fx-sess-pricing', sessionName: 'Refactor pricing' }
} as const

interface Raw {
  h: number
  m: number
  sess: keyof typeof SESSIONS
  add: number
  del: number
  files: { p: string; k: ChangeType }[]
  gloss: string
  diff: Tuple[]
}

const RAW: Raw[] = [
  {
    h: 13, m: 2, sess: 'csv', add: 11, del: 0, files: [{ p: 'app/src/lib/csv.ts', k: 'A' }],
    gloss: 'While adding CSV export, created the serializer it rests on — a toCSV helper joining the header row and the data rows into one string.',
    diff: [
      ['add', 0, 1, 'export function toCSV(rows: Row[]): string {'],
      ['add', 0, 2, "  const head = Object.keys(rows[0] ?? {}).join(',');"],
      ['add', 0, 3, "  const body = rows.map(r => Object.values(r).join(',')).join('\\n');"],
      ['add', 0, 4, '  return `${head}\\n${body}`;'],
      ['add', 0, 5, '}']
    ]
  },
  {
    h: 13, m: 6, sess: 'csv', add: 9, del: 1, files: [{ p: 'app/src/pages/Reports.tsx', k: 'M' }],
    gloss: 'Wired a "Download CSV" button into the Reports toolbar, calling the new export handler.',
    diff: [
      ['ctx', 42, 42, '  const rows = useReportRows(range);'],
      ['del', 47, 0, '    <Toolbar>'],
      ['add', 0, 47, '    <Toolbar><Button variant="secondary" onClick={handleExport}>Download CSV</Button>'],
      ['ctx', 48, 48, '      <RangePicker value={range} />']
    ]
  },
  {
    h: 13, m: 11, sess: 'pricing', add: 6, del: 2, files: [{ p: 'app/src/main/agent/turn/runner.ts', k: 'M' }],
    gloss: 'The turn runner now passes steering input through to q.send instead of sending the bare prompt.',
    diff: [
      ['ctx', 40, 40, '  async runTurn(input: TurnInput): Promise<void> {'],
      ['del', 42, 0, '    q.send(input.prompt)'],
      ['add', 0, 42, '    q.send(input.prompt, { steering: input.steer })'],
      ['ctx', 43, 43, '    for await (const msg of q.stream) this.route(msg)']
    ]
  },
  {
    h: 13, m: 17, sess: 'csv', add: 4, del: 4, files: [{ p: 'app/src/renderer/src/components/ChangesPanel.tsx', k: 'M' }],
    gloss: 'Swapped the order of file name and directory in the changes-panel rows — the name now leads.',
    diff: [
      ['del', 93, 0, '                    {f.dir && <span className="fdir">{f.dir}</span>}'],
      ['del', 94, 0, '                    <span className="fbase">{f.fileName}</span>'],
      ['add', 0, 93, '                    <span className="fbase">{f.fileName}</span>'],
      ['add', 0, 94, '                    {f.dir && <span className="fdir">{f.dir}</span>}']
    ]
  },
  {
    h: 13, m: 22, sess: 'pricing', add: 14, del: 2, files: [{ p: 'app/src/renderer/src/index.css', k: 'M' }],
    gloss: 'Restyled the file-header name cell into a two-line column layout so long paths wrap instead of truncating.',
    diff: [
      ['ctx', 5338, 5338, '.file-h .fname {'],
      ['del', 5342, 0, '  white-space: nowrap; overflow: hidden;'],
      ['add', 0, 5342, '  display: flex; flex-direction: column; gap: 1px;'],
      ['add', 0, 5343, '  overflow: hidden;'],
      ['ctx', 5348, 5349, '}']
    ]
  },
  {
    h: 13, m: 28, sess: 'pricing', add: 21, del: 0, files: [{ p: 'app/src/renderer/src/components/thread/turn/TurnStat.tsx', k: 'A' }],
    gloss: 'While refactoring the pricing stats, added the TurnStat component — reads a turn’s work record from the store and renders duration + token counts.',
    diff: [
      ['add', 0, 1, "import { useStore } from '../../state'"],
      ['add', 0, 2, "import { fmtDuration, fmtTokens } from './workFormat'"],
      ['add', 0, 4, 'export function TurnStat({ anchorId }: { anchorId: string }) {'],
      ['add', 0, 5, '  const work = useStore((s) => s.turnWork[anchorId])'],
      ['add', 0, 6, '  if (!work) return null']
    ]
  },
  {
    h: 13, m: 34, sess: 'csv', add: 3, del: 1, files: [{ p: 'documents/product/backlog.md', k: 'M' }],
    gloss: 'Backlog housekeeping — CSV export marked landed, a rendered-diff polish pass queued.',
    diff: [
      ['ctx', 12, 12, '## Next'],
      ['del', 14, 0, '- CSV export (in design)'],
      ['add', 0, 14, '- CSV export (landed 13:06 — verify with PM)'],
      ['add', 0, 15, '- Rendered-diff polish pass']
    ]
  },
  {
    h: 13, m: 41, sess: 'pricing', add: 0, del: 18, files: [{ p: 'app/src/renderer/src/components/thread/LegacyStat.tsx', k: 'D' }],
    gloss: 'Deleted LegacyStat — fully superseded by the new TurnStat component; no remaining imports.',
    diff: [
      ['del', 1, 0, "import { legacyFmt } from './legacy'"],
      ['del', 3, 0, 'export function LegacyStat() {'],
      ['del', 4, 0, '  // superseded by TurnStat — removed'],
      ['del', 5, 0, '}']
    ]
  },
  {
    h: 13, m: 47, sess: 'csv', add: 7, del: 0,
    files: [
      { p: 'app/src/pages/Reports.tsx', k: 'M' },
      { p: 'documents/design/screens/changes.md', k: 'M' }
    ],
    gloss: 'Wired the export-all variant through the Reports page and the changes spec in one step — the "download everything" follow-up to the per-range export.',
    diff: [
      ['ctx', 60, 60, '  const handleExport = () => downloadCSV(toCSV(rows), name);'],
      ['add', 0, 61, '  const handleExportAll = () => downloadCSV(toCSV(allRows), `${name}-full`);'],
      ['ctx', 62, 62, '  return (']
    ]
  },
  {
    h: 13, m: 55, sess: 'pricing', add: 7, del: 3, files: [{ p: 'app/src/main/agent/turn/runner.ts', k: 'M' }],
    gloss: 'Split route() — assistant and result messages now go to dedicated emit methods instead of one text path.',
    diff: [
      ['ctx', 78, 78, '  private route(msg: SDKMessage): void {'],
      ['del', 79, 0, "    if (msg.type === 'assistant') this.emitText(msg)"],
      ['add', 0, 79, "    if (msg.type === 'assistant') this.emitAssistant(msg)"],
      ['add', 0, 80, "    if (msg.type === 'result') this.emitResult(msg)"],
      ['ctx', 81, 82, '  }']
    ]
  }
]

function build(raw: Raw, idx: number): {
  point: TimelinePoint
  diff: TimelinePointDiff
  gloss: string
} {
  const pointId = `fx-${idx + 1}`
  const sess = SESSIONS[raw.sess]
  const files = raw.files.map((f, i) => ({
    ...fileMeta(f.p),
    changeType: f.k,
    additions: i === 0 ? raw.add : 0,
    deletions: i === 0 ? raw.del : 0
  }))
  const diffFiles: FileChange[] = files.map((f, i) => ({
    ...f,
    hunks: i === 0 ? lines(raw.diff) : []
  }))
  return {
    point: {
      pointId,
      ...sess,
      at: new Date(2026, 6, 5, raw.h, raw.m).getTime(),
      files,
      additions: raw.add,
      deletions: raw.del,
      promptPreview: raw.gloss.slice(0, 60),
      gloss: { state: 'none' }
    },
    diff: { pointId, files: diffFiles },
    gloss: raw.gloss
  }
}

const BUILT = RAW.map(build)

export const FIXTURE_POINTS: TimelinePoint[] = BUILT.map((b) => b.point)
export const FIXTURE_DIFFS: Record<string, TimelinePointDiff> = Object.fromEntries(
  BUILT.map((b) => [b.point.pointId, b.diff])
)
export const FIXTURE_GLOSSES: Record<string, string> = Object.fromEntries(
  BUILT.map((b) => [b.point.pointId, b.gloss])
)

const SIM: Raw[] = [
  {
    h: 14, m: 2, sess: 'pricing', add: 5, del: 1, files: [{ p: 'app/src/main/agent/turn/runner.ts', k: 'M' }],
    gloss: 'emitResult now stamps results with the clock and records usage into metrics.',
    diff: [
      ['ctx', 90, 90, '  private emitResult(msg: SDKResult): void {'],
      ['del', 91, 0, '    this.events.push(toResult(msg))'],
      ['add', 0, 91, '    this.events.push(toResult(msg, this.clock.now()))'],
      ['add', 0, 92, '    this.metrics.record(msg.usage)']
    ]
  },
  {
    h: 14, m: 5, sess: 'csv', add: 8, del: 0, files: [{ p: 'app/src/renderer/src/components/ChangesPanel.tsx', k: 'M' }],
    gloss: 'Added an ExportChip to the changes-panel footer, reusing the toolbar’s export handler.',
    diff: [
      ['ctx', 120, 120, '      <footer className="panel-foot">'],
      ['add', 0, 121, '        <ExportChip onClick={handleExport} />'],
      ['ctx', 122, 122, '      </footer>']
    ]
  },
  {
    h: 14, m: 8, sess: 'pricing', add: 12, del: 4,
    files: [
      { p: 'app/src/renderer/src/index.css', k: 'M' },
      { p: 'app/src/pages/Reports.tsx', k: 'M' }
    ],
    gloss: 'Panel-footer spacing widened and centered; Reports adjusted to match the new footer layout.',
    diff: [
      ['ctx', 610, 610, '.panel-foot {'],
      ['del', 612, 0, '  gap: 4px;'],
      ['add', 0, 612, '  gap: 7px; align-items: center;'],
      ['ctx', 613, 614, '}']
    ]
  }
]

export function fixtureTmApi(): TmApi {
  let handler: ((p: TimelinePush) => void) | null = null
  let timer: ReturnType<typeof setInterval> | undefined
  let simN = 0
  const points = [...FIXTURE_POINTS]
  const diffs = { ...FIXTURE_DIFFS }
  const glosses = { ...FIXTURE_GLOSSES }

  return {
    onTimeline(h) {
      handler = h
      return () => {
        if (handler === h) handler = null
      }
    },
    async enterTimeMachine(sessionId) {
      setTimeout(() => {
        handler?.({ kind: 'snapshot', sessionId, projectName: 'fixture', points: [...points] })
      }, 0)
      timer = setInterval(() => {
        const built = build(SIM[simN % SIM.length]!, 100 + simN)
        built.point.at = Date.now()
        simN++
        points.push(built.point)
        diffs[built.point.pointId] = built.diff
        glosses[built.point.pointId] = built.gloss
        handler?.({ kind: 'append', sessionId, point: built.point })
      }, 2500)
    },
    async leaveTimeMachine() {
      clearInterval(timer)
    },
    async readTimelinePointDiff(_sessionId, pointId) {
      return diffs[pointId] ?? { pointId, files: [] }
    },
    async requestPointGloss(sessionId, pointId) {
      setTimeout(() => {
        const text = glosses[pointId]
        const gloss: TimelineGloss = text ? { state: 'ready', text } : { state: 'failed' }
        handler?.({ kind: 'gloss', sessionId, pointId, gloss })
      }, 1100)
      return { accepted: true }
    }
  }
}
