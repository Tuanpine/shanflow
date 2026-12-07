// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app, dialog, shell } from "electron";
import { updateDialog } from "../updates/update-dialog";
import type { AppUpdates } from "./update-wiring";

export async function checkForUpdates(updates: AppUpdates): Promise<void> {
  const outcome = await updates.checkNow();
  const box = updateDialog(outcome, app.getVersion());
  const { response } = await dialog.showMessageBox({
    type: "info",
    ...box,
    defaultId: 0,
    cancelId: box.buttons.length - 1,
    noLink: true,
  });
  if (response !== 0) return;
  if (outcome.kind === "ready") updates.restart();
  if (outcome.kind === "link") void shell.openExternal(outcome.update.url);
}
