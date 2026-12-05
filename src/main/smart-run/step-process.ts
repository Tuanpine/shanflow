// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export interface StepSpawnOptions {
  readonly cwd: string
  readonly env: NodeJS.ProcessEnv
}

export interface StepProcess {
  onOutput(listener: (chunk: string) => void): void
  onSettled(listener: (exitCode: number | null) => void): void
  write(text: string): void
  interrupt(): void
  killTree(): void
}

export interface StepSpawner {
  spawn(command: string, options: StepSpawnOptions): StepProcess
  launchDetached(command: string, options: StepSpawnOptions): void
}
