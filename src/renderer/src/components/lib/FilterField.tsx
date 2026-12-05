// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { InputHTMLAttributes, KeyboardEvent, MouseEvent, Ref } from 'react'
import { Close, Search } from '../icons'

export interface FilterFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  icon?: boolean
  onClear?: () => void
  clearTitle?: string
  ref?: Ref<HTMLInputElement>
}

function keepDigits(e: KeyboardEvent<HTMLInputElement>): void {
  if (/^\d$/.test(e.key) && !e.metaKey && !e.ctrlKey && !e.altKey) e.stopPropagation()
}

export function FilterField({ icon, onClear, clearTitle = 'Clear filter', className, onKeyDown, ...input }: FilterFieldProps) {
  const cls = `filter-field${icon ? ' has-icon' : ''}${className ? ` ${className}` : ''}`
  const keys = (e: KeyboardEvent<HTMLInputElement>): void => {
    onKeyDown?.(e)
    keepDigits(e)
  }
  if (!icon) return <input type="text" spellCheck={false} autoComplete="off" {...input} className={cls} onKeyDown={keys} />
  const clear = (e: MouseEvent<HTMLButtonElement>): void => {
    onClear?.()
    ;(e.currentTarget.previousElementSibling as HTMLInputElement).focus()
  }
  return (
    <div className={cls}>
      <Search aria-hidden />
      <input type="text" spellCheck={false} autoComplete="off" {...input} onKeyDown={keys} />
      {onClear && (
        <button type="button" className="ff-clear" data-tip={clearTitle} aria-label="Clear filter" hidden={!input.value} onClick={clear}>
          <Close />
        </button>
      )}
    </div>
  )
}
