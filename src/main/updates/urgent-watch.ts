// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AvailableUpdate } from "@shared/protocol";
import { logger } from "../platform/logger";
import { systemClock, type TimerClock } from "../platform/timer-clock";
import { isNewer, UPDATE_POLICY, type UpdateFetch } from "./update-check";

const log = logger("updates");

export const URGENT_POLICY = { everyMs: 10 * 60 * 1000 } as const;

export interface UrgentSource {
  manifestUrl: string;
  running: string;
  fetch: UpdateFetch;
}

export interface UrgentCheck {
  current(): AvailableUpdate | null;
  checkNow(): Promise<AvailableUpdate | null>;
}

export function urgentOf(body: unknown): string | null {
  const urgent = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const version = urgent["urgent"];
  return typeof version === "string" && /^\d+\.\d+\.\d+$/.test(version) ? version : null;
}

export class UrgentWatch {
  private cancel = (): void => undefined;

  public constructor(
    private readonly source: UrgentSource,
    private readonly check: UrgentCheck,
    private readonly clock: TimerClock = systemClock,
  ) {}

  public start(): void {
    this.schedule();
  }

  public stop(): void {
    this.cancel();
  }

  private schedule(): void {
    this.cancel = this.clock.after(URGENT_POLICY.everyMs, () => void this.read());
  }

  private async read(): Promise<void> {
    try {
      const reply = await this.source.fetch(this.source.manifestUrl, {
        method: "GET",
        signal: AbortSignal.timeout(UPDATE_POLICY.timeoutMs),
      });
      const urgent = reply.ok ? urgentOf(await reply.json()) : null;
      const have = this.check.current()?.version ?? this.source.running;
      if (urgent && isNewer(urgent, have)) {
        log.info(`version ${urgent} is marked urgent: checking now`);
        await this.check.checkNow();
      }
    } catch {
    }
    this.schedule();
  }
}
