// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ReactNode } from 'react'
import { useStore } from '../../store'
import type { Aside } from '../../store/types'
import { keyTip } from '../lib/chords'
import { LockGlyph, PlusGlyph } from './asideGlyphs'
import { AsideName } from './AsideName'

const READ_ONLY_TIP = 'Never writes to the session'

function ReadOnly() {
  return (
    <span className="ro" data-tip={READ_ONLY_TIP}>
      <LockGlyph />
      Read-only
    </span>
  )
}

export interface AsideHeadParts {
  title: ReactNode
  meta: ReactNode
  actions: ReactNode
  onBack: (() => void) | undefined
}

export function useAsideHead(inAside: boolean, aside: Aside | undefined): AsideHeadParts {
  const openNewAside = useStore((s) => s.openNewAside)
  const showAsideList = useStore((s) => s.showAsideList)
  const title = inAside ? (
    <span className="ax-title q">{aside ? <AsideName aside={aside} /> : 'New side chat'}</span>
  ) : (
    <span className="ax-title nm" data-tip="Side chats" {...keyTip('asides')}>
      Side chats
    </span>
  )
  const actions = (!inAside || aside) && (
    <button type="button" className="ico-btn new" aria-label="New side chat" data-tip="New side chat" {...keyTip('newInPanel')} onClick={openNewAside}>
      <PlusGlyph />
    </button>
  )
  return { title, meta: inAside ? undefined : <ReadOnly />, actions, onBack: inAside ? showAsideList : undefined }
}
