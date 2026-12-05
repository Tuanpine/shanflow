// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { DiffIgnore, DiffLayout, FileChange } from '@shared/protocol'
import type { Chord } from '@shared/shortcuts/chord'
import { VmMenu } from '../../components/lib/VmMenu'
import { Gear } from '../../components/icons'
import { IgnoreWhitespaceMenu } from '../IgnoreWhitespaceMenu'
import { ownKeyTip } from '../../components/lib/keyHint'
import { keyTip } from '../../components/lib/chords'

const Ic = ({ d }: { d: string }): React.JSX.Element => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
    <path d={d} />
  </svg>
)
const OPEN = 'M9 2.5h4.5V7M13.5 2.5 8 8M11.5 9.5v3a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1h3'
const PREV_FILE = 'M13.5 8h-11M6.5 4 2.5 8l4 4'
const NEXT_FILE = 'M2.5 8h11M9.5 4l4 4-4 4'
const PREV_CHG = 'M8 13.5v-11M4 6.5l4-4 4 4'
const NEXT_CHG = 'M8 2.5v11M4 9.5l4 4 4-4'
const COLLAPSE = 'M4 3l4 3 4-3M4 13l4-3 4 3'
const EXPAND = 'M4 6l4-3 4 3M4 10l4 3 4-3'
const SYNC =
  'M4.5 2.5v11M2.8 4.2l1.7-1.7 1.7 1.7M2.8 11.8l1.7 1.7 1.7-1.7M11.5 2.5v11M9.8 4.2l1.7-1.7 1.7 1.7M9.8 11.8l1.7 1.7 1.7-1.7M4.5 8h7'

function IconBtn({
  d,
  label,
  keys,
  tip,
  onClick,
  disabled,
  pressed,
  className
}: {
  d: string
  label: string
  keys?: Chord
  tip?: string
  onClick: () => void
  disabled?: boolean
  pressed?: boolean
  className?: string
}): React.JSX.Element {
  return (
    <button
      type="button"
      className={`icon-btn rd-btn${className ? ` ${className}` : ''}`}
      aria-label={label}
      data-tip={label}
      {...(keys ? ownKeyTip(keys) : tip ? keyTip(tip) : {})}
      disabled={disabled}
      {...(pressed != null ? { 'aria-pressed': pressed } : {})}
      onClick={onClick}
    >
      <Ic d={d} />
    </button>
  )
}

export const dirLabel = (dir: string): string =>
  (dir.startsWith('/') ? '/ ' : '') + dir.replace(/\/$/, '').split('/').filter(Boolean).join(' / ')

export function FileIdent({ file }: { file: FileChange }): React.JSX.Element {
  const kind = file.outside
    ? 'outside'
    : file.changeType === 'A' || file.changeType === 'N'
      ? 'new'
      : file.changeType === 'D'
        ? 'deleted'
        : ''
  return (
    <span className="fname" data-tip={file.path}>
      <span className="b">{file.fileName}</span>
      {kind && (
        <span className="kind" data-tip={file.outside ? 'Outside the project' : undefined}>
          {kind}
        </span>
      )}
    </span>
  )
}

export interface FileStep {
  at: number
  count: number
  step: (d: 1 | -1) => void
}

export function FileActs({ onOpen, files }: { onOpen?: (() => void) | undefined; files?: FileStep | undefined }): React.JSX.Element {
  return (
    <>
      {onOpen && <IconBtn d={OPEN} label="Open in viewer" tip="openAtChange" onClick={onOpen} />}
      {files && files.count > 1 && (
        <span className="stepper files">
          <IconBtn d={PREV_FILE} label="Previous file" disabled={files.at <= 0} onClick={() => files.step(-1)} />
          <span className="pos">{`${files.at + 1} / ${files.count}`}</span>
          <IconBtn d={NEXT_FILE} label="Next file" disabled={files.at >= files.count - 1} onClick={() => files.step(1)} />
        </span>
      )}
    </>
  )
}

export function DiffBar(p: {
  cur: number
  count: number
  canPrev: boolean
  canNext: boolean
  onStep: (d: 1 | -1) => void
  layout: DiffLayout | null
  narrow: boolean
  onLayout: (l: DiffLayout) => void
  ignore: DiffIgnore
  onIgnore?: ((i: DiffIgnore) => void) | undefined
  collapse: boolean | null
  onCollapse: () => void
  sync: boolean | null
  onSync: () => void
  wrap: boolean
  onWrap: () => void
  extra?: React.ReactNode
}): React.JSX.Element {
  return (
    <div className="row r2">
      <span className="grp g1">
        <span className="stepper">
          <IconBtn d={PREV_CHG} label="Previous change" keys={{ alt: true, key: 'ArrowUp' }} disabled={!p.canPrev} onClick={() => p.onStep(-1)} />
          <IconBtn d={NEXT_CHG} label="Next change" keys={{ alt: true, key: 'ArrowDown' }} disabled={!p.canNext} onClick={() => p.onStep(1)} />
        </span>
        {(p.layout || p.onIgnore || p.extra) && <span className="sep" />}
        {p.layout && (
          <VmMenu
            className="lay-dd"
            tag="Layout:"
            current={p.layout}
            rungs={[
              {
                id: 'split',
                label: 'Side by side',
                checked: p.layout === 'split',
                ...(p.narrow ? { disabled: { note: 'too narrow', tip: 'Needs a wider panel' } } : {})
              },
              { id: 'unified', label: 'Unified', checked: p.layout === 'unified' }
            ]}
            title="Layout"
            label="Diff layout"
            onPick={(id) => p.onLayout(id as DiffLayout)}
          />
        )}
        {p.onIgnore && <IgnoreWhitespaceMenu ignore={p.ignore} onIgnore={p.onIgnore} />}
        {p.extra}
      </span>
      <ViewGroup {...p} />
    </div>
  )
}

function ViewGroup(p: Parameters<typeof DiffBar>[0]): React.JSX.Element {
  return (
    <span className="grp g2">
      {(p.collapse != null || p.sync != null) && <span className="sep" />}
      {p.collapse != null && (
        <IconBtn
          d={p.collapse ? EXPAND : COLLAPSE}
          label={p.collapse ? 'Expand unchanged' : 'Collapse unchanged'}
          onClick={p.onCollapse}
        />
      )}
      {p.sync != null && <IconBtn d={SYNC} label="Sync scroll" className="tg" pressed={p.sync} onClick={p.onSync} />}
      <span className="grow" />
      <span className="chg-count">
        {p.count ? `${Math.min(p.cur, p.count - 1) + 1} / ${p.count} change${p.count === 1 ? '' : 's'}` : 'No changes'}
      </span>
      <VmMenu
        multi
        className="set-dd"
        buttonLabel=""
        buttonIcon={<Gear />}
        rungs={[{ id: 'wrap', label: 'Wrap long lines', checked: p.wrap }]}
        title="Settings"
        label="Reader settings"
        onPick={p.onWrap}
      />
    </span>
  )
}

export interface SideTitle {
  base: React.ReactNode
  current: React.ReactNode
}

export function SideTitles({ t, split, one }: { t: SideTitle; split: boolean; one: 'add' | 'del' | null }): React.JSX.Element {
  if (split)
    return (
      <div className="titles split">
        <span className="t l">{t.base}</span>
        <span className="t r">{t.current}</span>
      </div>
    )
  return (
    <div className="titles">
      <span className="t u">
        {one === 'add' ? t.current : one === 'del' ? t.base : (
          <>
            {t.base}
            <span>→</span>
            {t.current}
          </>
        )}
      </span>
    </div>
  )
}
