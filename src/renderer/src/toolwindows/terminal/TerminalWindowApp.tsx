// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useEffect } from 'react'
import type { ToolScope } from '@shared/protocol'
import { ToolWindowFrame } from '../ToolWindowFrame'
import { useToolPush } from '../toolPush'
import { pressed } from '../toolKeys'
import { applyTerminalPush, useTerminalWindow } from './terminalWindowState'
import { TerminalWindowList } from './TerminalWindowList'
import { TerminalWindowDetail } from './TerminalWindowDetail'
import './terminal-window.css'

export function TerminalWindowApp({ scope }: { scope: ToolScope | null }): React.JSX.Element {
  useToolPush(applyTerminalPush)
  const projectName = useTerminalWindow((s) => s.projectName)

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (!pressed('rail.terminal', e)) return
      e.preventDefault()
      void window.api.pressToolWindow('terminal')
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [])

  return (
    <ToolWindowFrame
      tool="terminal"
      scope={scope}
      offered={['float', 'dock', 'full']}
      title={
        <>
          Terminal{projectName && <span className="tw-proj"> — {projectName}</span>}
        </>
      }
    >
      <div className="tw-split">
        <TerminalWindowList />
        <TerminalWindowDetail />
      </div>
    </ToolWindowFrame>
  )
}
