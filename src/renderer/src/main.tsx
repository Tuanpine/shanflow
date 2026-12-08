// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import { useStore } from './store'
import { trace } from './components/lib/trace'
import { loadKeyboardLayout } from './components/lib/chords'
import { openLinkInApp } from './components/browser/openLink'
import { FileLinkFolderContext, FileLinkOpenContext, LinkOpenContext } from './components/thread/prose/ThreadLink'
import { linkFolders, openFileFromEvent } from './components/lib/openFile'
import { FileMenu } from './components/thread/prose/FileMenu'
import { FileLinkMenuContext } from './components/thread/prose/useFileMenu'
import { restoreToolWidths } from './components/lib/placement/widths'
import { bindKeepAwake } from './store/keep-awake'
import { bindUsageWatch } from './store/usage-watch'
import { bindSideSlot } from './store/side-slot'
import { bindWebLinkCopy } from './components/thread/prose/webCopy'
import { bindCodexWatch } from './store/codex-watch'
import '@fontsource-variable/instrument-sans'
import '@fontsource-variable/jetbrains-mono'
import './index.css'
import './fileviewer/fileviewer.css'
import './review/review.css'
import './review/reader/reader.css'

;(window as unknown as { store: typeof useStore }).store = useStore
bindKeepAwake(useStore)
bindUsageWatch(useStore)
bindSideSlot(useStore)
bindWebLinkCopy()
bindCodexWatch(useStore)

for (const type of ['dragover', 'drop'] as const) {
  window.addEventListener(type, (e: DragEvent) => {
    if (e.dataTransfer?.types.includes('Files')) e.preventDefault()
  })
}

const savedSidebar = localStorage.getItem('sidebarWidth')
if (savedSidebar) document.documentElement.style.setProperty('--sidebar-w', savedSidebar)
const savedPanel = localStorage.getItem('panelWidth')
if (savedPanel) document.documentElement.style.setProperty('--panel-w', savedPanel)
restoreToolWidths()

trace('app')('boot', { window: 'main' })
loadKeyboardLayout()

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LinkOpenContext.Provider value={openLinkInApp}>
      <FileLinkOpenContext.Provider value={openFileFromEvent}>
        <FileLinkMenuContext.Provider value={FileMenu}>
          <FileLinkFolderContext.Provider value={linkFolders}>
            <App />
          </FileLinkFolderContext.Provider>
        </FileLinkMenuContext.Provider>
      </FileLinkOpenContext.Provider>
    </LinkOpenContext.Provider>
  </React.StrictMode>
)
