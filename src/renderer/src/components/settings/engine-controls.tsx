// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { AgentEngine } from '@shared/protocol'
import { modelLabelFromRaw } from '@shared/protocol'
import { ENGINES, ENGINE_NAME, EXTERNAL_ENGINES } from '@shared/engines'
import { useStore } from '../../store'
import { codexOffered } from '../composer/engine-models'
import { ENGINE_MARK } from '../icons/engine'
import { useCopyFeedback } from '../lib/clipboard'

type Option = { value: string; label: string }

const EXTERNAL_DEFAULTS: ReadonlySet<string> = new Set(EXTERNAL_ENGINES.map((e) => ENGINES[e].defaultModel))

export function EngLbl({ engine, text, sub }: { engine: AgentEngine; text?: string; sub?: string }) {
  const Mark = ENGINE_MARK[engine]
  return (
    <div className="eng-lbl">
      <Mark aria-hidden />
      {text ?? ENGINE_NAME[engine]}
      {sub && <span className="sub">{sub}</span>}
    </div>
  )
}

export function ToolLbl({
  label,
  source,
  title,
  children
}: {
  label: string
  source: string
  title?: string
  children?: ReactNode
}) {
  return (
    <div className="side-lbl lbl tool-lbl" data-tip={title}>
      {label}
      <span className="sub">{source}</span>
      {children}
    </div>
  )
}

export function CmdCopy({ cmd, shown = cmd }: { cmd: string; shown?: string | undefined }) {
  const { copied, copy } = useCopyFeedback(() => cmd)
  return (
    <span className="cmd" data-tip={shown === cmd ? undefined : cmd}>
      {shown}
      <button type="button" data-tip="Copy" onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  )
}

export function useShowEngines(): boolean {
  return useStore(codexOffered)
}

export function withCurrent(options: Option[], value: string | undefined, label?: string): Option[] {
  if (value === undefined || value === '' || options.some((o) => o.value === value)) return options
  const name = EXTERNAL_DEFAULTS.has(value) ? 'Default' : (label ?? modelLabelFromRaw(value))
  return [{ value, label: name }, ...options]
}
