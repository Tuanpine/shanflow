// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import React from 'react'
import ReactDOM from 'react-dom/client'
import { HOSTED_TOOLS, ToolWindowRoot, type HostedTool } from './toolwindows/ToolWindowRoot'
import { applyToolWindowSettings } from './toolwindows/windowSettings'
import { trace } from './components/lib/trace'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import './toolwindows/tool-window.css'

const tool = location.hash.slice(1) as HostedTool

void applyToolWindowSettings()
trace('app')('boot', { window: 'tool', tool })

if (HOSTED_TOOLS.includes(tool))
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <ToolWindowRoot tool={tool} />
    </React.StrictMode>
  )
