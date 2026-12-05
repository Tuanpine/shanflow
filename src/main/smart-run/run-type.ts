// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { SmartRunType } from '@shared/protocol'

const KEEPS_RUNNING =
  /\b(?:dev|serve|server|start|preview|watch|storybook|runserver|up|bootRun|uvicorn|gunicorn|nodemon)\b|--watch\b|\brails\s+s\b/
const FINISHES = /(?:^|\s)(?:-d|--detach)\b|\b(?:build|test|lint|deploy|publish|release|migrate)\b/

const BINDS = /\bbinds\b/

export function typeOfContract(steps: readonly string[], consequence = ''): SmartRunType {
  const last = steps[steps.length - 1] ?? ''
  if (FINISHES.test(last)) return 'task'
  return KEEPS_RUNNING.test(last) || BINDS.test(consequence) ? 'service' : 'task'
}

export const isRunType = (v: unknown): v is SmartRunType => v === 'task' || v === 'service'
