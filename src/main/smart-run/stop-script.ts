// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { StepSpawner, StepSpawnOptions } from './step-process'

export const STOP_GRACE_MS = 5_000

export async function runStopScript(spawner: StepSpawner, script: string, options: StepSpawnOptions): Promise<void> {
  const proc = spawner.spawn(script, options)
  const settled = await new Promise<boolean>((resolve) => {
    proc.onSettled(() => resolve(true))
    setTimeout(() => resolve(false), STOP_GRACE_MS).unref()
  })
  if (!settled) proc.killTree()
}
