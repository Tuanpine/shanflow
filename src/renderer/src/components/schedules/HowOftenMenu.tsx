// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment, useEffect, useRef, useState } from 'react'
import { Check } from '../icons'
import { RailMenu, type MenuPos } from '../sidebar/RailMenu'
import { useReturnFocus } from './focus'
import { ChevMark } from './marks'
import { stepOption } from './RunsInPicker'
import { menuUnder } from './ScheduleMenu'
import { CHOICE_GROUPS, offInSession, SESSION_OFF_WHY, type WhenChoice } from './when-form'

interface Props {
  choice: WhenChoice | null
  inSession: boolean
  onPick: (choice: WhenChoice) => void
}

interface ListProps extends Props {
  pos: MenuPos
  trigger: React.RefObject<HTMLButtonElement | null>
  onClose: () => void
}

const labelOf = (choice: WhenChoice | null): string => CHOICE_GROUPS.flat().find((c) => c.value === choice)?.label ?? 'How often'

function ChoiceList({ choice, inSession, onPick, pos, trigger, onClose }: ListProps) {
  const ref = useRef<HTMLDivElement>(null)
  useReturnFocus()
  useEffect(() => {
    const menu = ref.current
    ;(menu?.querySelector<HTMLElement>('[aria-selected="true"]') ?? menu?.querySelector<HTMLElement>('[role="option"]'))?.focus()
  }, [])
  return (
    <RailMenu pos={pos} onClose={onClose} className="sch-menu hpop" menuRef={ref} alsoInside={[trigger]}>
      <div role="listbox" aria-label="How often" onKeyDown={stepOption}>
        {CHOICE_GROUPS.map((group, i) => (
          <Fragment key={group[0]?.value}>
            {i > 0 && <div className="rail-div" role="separator" />}
            {group.map((c) => {
              const off = inSession && offInSession(c.value)
              const on = c.value === choice
              return (
                <button
                  key={c.value}
                  type="button"
                  role="option"
                  aria-selected={on}
                  aria-disabled={off || undefined}
                  data-tip={off ? SESSION_OFF_WHY : undefined}
                  onClick={() => {
                    if (off) return
                    onPick(c.value)
                    onClose()
                  }}
                >
                  {c.label}
                  {on && <Check className="rm-cur" />}
                </button>
              )
            })}
          </Fragment>
        ))}
      </div>
    </RailMenu>
  )
}

export function HowOftenMenu({ choice, inSession, onPick }: Props) {
  const [pos, setPos] = useState<MenuPos | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const unpicked = choice === null
  useEffect(() => {
    if (!unpicked || !trigger.current) return
    trigger.current.focus()
    setPos(menuUnder(trigger.current))
  }, [unpicked])
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="pick w-rep"
        aria-label="How often"
        aria-haspopup="listbox"
        aria-expanded={!!pos}
        onClick={(e) => setPos(pos ? null : menuUnder(e.currentTarget))}
      >
        {labelOf(choice)}
        <ChevMark />
      </button>
      {pos && <ChoiceList choice={choice} inSession={inSession} onPick={onPick} pos={pos} trigger={trigger} onClose={() => setPos(null)} />}
    </>
  )
}
