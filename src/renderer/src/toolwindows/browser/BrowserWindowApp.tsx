// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ToolScope } from '@shared/protocol'
import { ToolWindowFrame } from '../ToolWindowFrame'
import { BrowserWindowView } from './BrowserWindowView'

export function BrowserWindowApp({ scope }: { scope: ToolScope | null }): React.JSX.Element {
  if (!scope) {
    return (
      <ToolWindowFrame tool="browser" scope={null} offered={['dock', 'full']}>
        <div className="tw-empty">Browser</div>
      </ToolWindowFrame>
    )
  }
  return <BrowserWindowView key={scope.sessionId} sessionId={scope.sessionId} />
}
