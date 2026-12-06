// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import * as app from '../../app-mcp-cards'
import { appCall, type McpItem } from './bus-cards'

export const isBrowserCall = (item: McpItem): boolean => app.isBrowserCall(item)

export const browserCard = (item: McpItem): ActionCard => app.browserCard(appCall(item))
