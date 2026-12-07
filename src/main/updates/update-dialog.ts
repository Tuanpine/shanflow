// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { AvailableUpdate } from "@shared/protocol";
import type { SelfUpdate } from "./self-update";

export type CheckOutcome =
  | { kind: "failed" }
  | { kind: "latest" }
  | { kind: "ready"; update: AvailableUpdate }
  | { kind: "downloading"; update: AvailableUpdate }
  | { kind: "link"; update: AvailableUpdate };

export function checkOutcome(
  update: AvailableUpdate | null,
  selfUpdate: Pick<SelfUpdate, "current" | "downloading"> | null,
): CheckOutcome {
  const ready = selfUpdate?.current();
  if (ready) return { kind: "ready", update: ready };
  if (!update) return { kind: "latest" };
  return { kind: selfUpdate?.downloading() ? "downloading" : "link", update };
}

export interface UpdateDialog {
  message: string;
  detail?: string;
  buttons: string[];
}

export function updateDialog(outcome: CheckOutcome, running: string): UpdateDialog {
  switch (outcome.kind) {
    case "failed":
      return { message: "Couldn't check for updates", detail: "Check your connection and try again.", buttons: ["OK"] };
    case "latest":
      return { message: "You're up to date", detail: `ShanFlow ${running} is the newest version.`, buttons: ["OK"] };
    case "ready":
      return { message: `ShanFlow ${outcome.update.version} is ready`, detail: "Restart ShanFlow to update.", buttons: ["Restart", "Later"] };
    case "downloading":
      return {
        message: `ShanFlow ${outcome.update.version} is downloading`,
        detail: "Restart to update shows in the title bar when it's ready.",
        buttons: ["OK"]
      };
    case "link":
      return { message: `ShanFlow ${outcome.update.version} is available`, buttons: ["Download", "Later"] };
  }
}
