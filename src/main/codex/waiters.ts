// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
export class Deferred<T> {
  public readonly promise: Promise<T>
  private settle: (value: T) => void = () => undefined

  public constructor() {
    this.promise = new Promise((resolve) => (this.settle = resolve))
  }

  public resolve(value: T): void {
    this.settle(value)
  }

  public within(timeoutMs: number, fallback: T): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<T>((resolve) => (timer = setTimeout(() => resolve(fallback), timeoutMs)))
    return Promise.race([this.promise, timeout]).finally(() => clearTimeout(timer))
  }
}

export class Waiters {
  private readonly checks = new Set<() => void>()

  public until(ready: () => boolean, timeoutMs: number): Promise<void> {
    if (ready()) return Promise.resolve()
    return new Promise((resolve) => {
      const settle = (): void => {
        clearTimeout(timer)
        this.checks.delete(check)
        resolve()
      }
      const check = (): void => {
        if (ready()) settle()
      }
      const timer = setTimeout(settle, timeoutMs)
      this.checks.add(check)
    })
  }

  public poke(): void {
    for (const check of [...this.checks]) check()
  }
}
