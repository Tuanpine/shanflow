// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { EngineAuth } from '@shared/protocol'
import { useStore } from '../../store'
import { canDownload, downloadLine } from '../engines/engine-copy'
import { CloseButton, SheetFrame } from './SheetFrame'

export function needsSetUp(auth: EngineAuth): boolean {
  return (auth.state === 'missing' || auth.state === 'unsupported') && canDownload(auth)
}

export function CodexSetUp({ auth }: { auth: EngineAuth }) {
  const download = useStore((s) => s.downloadEngine)
  const closeSheet = useStore((s) => s.closeSignIn)
  const d = auth.download
  const running = d?.received !== undefined || d?.installing === true
  const close = (): void => {
    void window.api.cancelEngineDownload('codex')
    closeSheet()
  }
  return (
    <SheetFrame title="Set up Codex" onClose={close}>
      <div className="si-body">
        <p>Download Codex, then sign in.</p>
        {d && (
          <div className="si-dl">
            Codex {d.version}
            <span data-tip={d.errorDetail}>{downloadLine(d)}</span>
          </div>
        )}
      </div>
      <div className="sheet-actions">
        <button type="button" className="btn primary" disabled={running} onClick={() => void download()}>
          {d?.error && !running ? 'Try again' : 'Download'}
        </button>
        <CloseButton label="Close" onClick={close} />
      </div>
    </SheetFrame>
  )
}
