// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import type { ActionCard, DiffLine } from '@shared/protocol'
import { langFromExt } from '@shared/file-lang'
import { Copy, Check, ExpandArrows, Folder } from '../../icons'
import { useStore } from '../../../store'
import { useCopyFeedback } from '../../lib/clipboard'
import { InlineImage } from '../prose/InlineImage'
import { FileLink, fullWindowTip } from './FileLink'
import { Diff } from '../../diff/Diff'
import type { ActionItem } from '../units'
import { TermOutput } from './TermOutput'
import type { BodyPlan, Payload } from './row-plan'

export function firstChangedLine(hunks: DiffLine[]): number | undefined {
  for (const h of hunks) {
    if (h.type === 'add' || h.type === 'del') return h.newNo ?? h.oldNo
  }
  return undefined
}

export function PathCopy({ text, what = '' }: { text: string; what?: string }) {
  const { copied, copy } = useCopyFeedback(() => text, 1200)
  return (
    <button
      className="act-path-copy"
      data-tip={what ? `Copy ${what}` : 'Copy'}
      onClick={(e) => {
        e.stopPropagation()
        copy()
      }}
    >
      {copied ? <Check /> : <Copy />}
    </button>
  )
}

export function PathRow({ path }: { path: string }) {
  return (
    <div className="act-path">
      <FileLink
        path={path}
        text={path}
        className="act-path-t act-openable"
        data-tip={fullWindowTip('file')}
      />
      <PathCopy text={path} what="path" />
    </div>
  )
}

function DetailRow({ text }: { text: string }) {
  return (
    <div className="act-path">
      <span className="act-path-t">{text}</span>
      <PathCopy text={text} />
    </div>
  )
}

export function DiffActs({ path, hunks, line }: { path: string; hunks: DiffLine[]; line: number | undefined }) {
  return (
    <div className="diff-acts">
      {hunks.length > 0 && (
        <button
          className="tail-act"
          aria-label="View diff"
          data-tip="View diff"
          onClick={(e) => {
            e.stopPropagation()
            useStore.getState().glanceDiff(path, hunks, line)
          }}
        >
          <ExpandArrows />
        </button>
      )}
      <button
        className="tail-act"
        aria-label="Open in Files"
        data-tip="Open in Files"
        onClick={(e) => {
          e.stopPropagation()
          useStore.getState().browseFile(path, line)
        }}
      >
        <Folder />
      </button>
    </div>
  )
}

function DiffBox({ card, diff }: { card: ActionCard; diff: NonNullable<ActionItem['diff']> }) {
  return (
    <>
      <div className="act-box">
        <Diff hunks={diff.hunks} lang={langFromExt(card.subtitle)} signs />
      </div>
      <DiffActs path={card.subtitle} hunks={diff.hunks} line={firstChangedLine(diff.hunks)} />
    </>
  )
}

function ActionPayload({ item, payload }: { item: ActionItem; payload: Payload }) {
  switch (payload.kind) {
    case 'message':
      return <div className="act-msg">{item.output}</div>
    case 'diff':
      return <DiffBox card={item.card} diff={payload.diff} />
    case 'term':
      return (
        <TermOutput
          cmd={payload.cmd}
          output={payload.output}
          running={item.card.status === 'running'}
          clipped={item.outputClipped === true}
        />
      )
    case 'none':
      return null
  }
}

export function ActionBody({
  item,
  plan,
  nested
}: {
  item: ActionItem
  plan: BodyPlan
  nested: ReactNode | undefined
}) {
  const { card } = item
  return (
    <div className="act-body">
      {plan.path && <PathRow path={card.subtitle} />}
      {plan.detail && <DetailRow text={plan.detail} />}
      <ActionPayload item={item} payload={plan.payload} />
      {nested}
      {!!card.images?.length && (
        <div className="act-imgs">
          {card.images.map((src, i) => (
            <InlineImage key={i} src={src} />
          ))}
        </div>
      )}
    </div>
  )
}
