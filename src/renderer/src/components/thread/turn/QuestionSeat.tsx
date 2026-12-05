// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useLayoutEffect, useRef } from 'react'
import type { ThreadItem } from '../../../store'
import { QuestionPrompt } from '../gates/QuestionPrompt'
import type { QuestionItem } from '../gates/QuestionRecords'

const isOpenAsync = (it: ThreadItem): it is QuestionItem =>
  it.role === 'question' && !!it.async && it.status === 'pending'

export const openAsyncQuestions = (items: ThreadItem[]): QuestionItem[] => items.filter(isOpenAsync)

export function QuestionSeat({ open }: { open: QuestionItem[] }) {
  const seat = useRef<HTMLDivElement>(null)
  const shown = open.length > 0
  useLayoutEffect(() => {
    if (!shown) return
    const el = seat.current!
    const thread = el.closest<HTMLElement>('.thread')!
    const fit = (): void => el.style.setProperty('--seat-max', `${thread.clientHeight / 2}px`)
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(thread)
    return () => ro.disconnect()
  }, [shown])
  if (!shown) return null
  return (
    <div className="q-seat" ref={seat}>
      {open.map((it) => (
        <QuestionPrompt key={it.id} item={it} />
      ))}
    </div>
  )
}
