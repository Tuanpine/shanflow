// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { SHARED_TOOL_WINDOW_COMMANDS, TOOL_WINDOW_PAGE, type ToolWindowSpec } from './spec'

export const browserWindowSpec: ToolWindowSpec = {
  tool: 'browser',
  scopeKind: 'session',
  page: TOOL_WINDOW_PAGE,
  width: 1200,
  height: 820,
  commands: [
    ...SHARED_TOOL_WINDOW_COMMANDS,
    'browserWindowPages',
    'browserOpenPage',
    'browserClosePage',
    'browserNavigate',
    'browserShown',
    'browserGuestAttached',
    'browserCursorArrived',
    'browserTakeOver',
    'browserSetViewport',
    'browserZoom',
    'browserSnapshot',
    'browserClearData',
    'browserFind',
    'browserStopFind',
    'browserPrint',
    'browserHistory',
    'browserForgetHistory',
    'browserCancelDownload',
    'browserShowDownload',
    'browserAnnotate',
    'browserAnnotateProbe',
    'browserAnnotateWheel',
    'browserAnnotateBoxes',
    'browserPageScroll',
    'browserWatchScroll'
  ],
  acceptsPtyInput: false
}
