// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ActionCard } from '@shared/protocol'
import * as app from '../../app-mcp-cards'
import { appCall, type McpItem } from './bus-cards'

export const isTerminalCall = (item: McpItem): boolean => app.isTerminalCall(item)

export const terminalCard = (item: McpItem): ActionCard => app.terminalCard(appCall(item))

export const computerCard = (item: McpItem): ActionCard | undefined => (app.isComputerCall(item) ? app.computerCard(appCall(item)) : undefined)
