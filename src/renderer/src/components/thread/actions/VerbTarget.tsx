// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { activateProps } from '../../lib/activate'
import { FileLink } from './FileLink'

export function VerbTarget({
  verb,
  verbClass = 'act-verb',
  anchor,
  path,
  text,
  title,
  targetClass = 'act-target',
  onOpen
}: {
  verb?: string | undefined
  verbClass?: string
  anchor?: boolean
  path?: string | undefined
  text: string
  title?: string | undefined
  targetClass?: string
  onOpen?: (() => void) | undefined
}) {
  return (
    <>
      {verb !== undefined && <span className={verbClass}>{verb}</span>}
      <span
        className={anchor ? `${targetClass} obj` : targetClass}
        data-tip={path ? undefined : title}
      >
        {path ? <FileLink path={path} text={text} title={title} /> : onOpen ? <OpenLink text={text} onOpen={onOpen} /> : text}
      </span>
    </>
  )
}

export function LivePhrase({ verb, anchor, text }: { verb: string | undefined; anchor: boolean; text: string }) {
  return (
    <span className="act-live">
      <span className="crest">
        {verb !== undefined && <span className="lv-verb">{`${verb} `}</span>}
        <span className={anchor ? 'lv-obj' : undefined}>{text}</span>
      </span>
    </span>
  )
}

function OpenLink({ text, onOpen }: { text: string; onOpen: () => void }) {
  return (
    <span className="act-openable" {...activateProps(() => onOpen())}>
      {text}
    </span>
  )
}
