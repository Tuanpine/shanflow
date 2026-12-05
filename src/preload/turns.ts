// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { BridgeFn, TurnApi } from '@shared/protocol'
import { command } from './command'

export const turnCommands: { [K in keyof TurnApi]: BridgeFn<K> } = {
  stageAttachment: command('stageAttachment'),
  stageAttachmentPath: command('stageAttachmentPath'),
  unstageAttachment: command('unstageAttachment'),
  sendPrompt: command('sendPrompt'),
  runCommand: command('runCommand'),
  interrupt: command('interrupt'),
  stopTask: command('stopTask'),
  getTaskOutput: command('getTaskOutput'),
  retractSteer: command('retractSteer'),
  sendSteersNow: command('sendSteersNow'),
  answerPermission: command('answerPermission'),
  answerPlanDecision: command('answerPlanDecision'),
  answerQuestion: command('answerQuestion')
}
