// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app, net } from "electron";
import type { AgentEvent, AvailableUpdate } from "@shared/protocol";
import type { MachineIdentity } from "../ports";
import { UpdateCheck } from "../updates/update-check";
import { MacUpdate, updatesItself } from "../updates/mac-update";
import { electronMacUpdater } from "../updates/electron-mac-updater";
import { appChannel } from "./app-channel";

export interface AppUpdates {
  current(): AvailableUpdate | null;
  restart(): void;
  quitDismissed(): void;
  installOnQuit(): boolean;
}

export function wireUpdates(
  machine: MachineIdentity,
  emit: (event: AgentEvent) => void,
): AppUpdates {
  const channel = appChannel();
  const announce = (update: AvailableUpdate): void =>
    emit({ type: "update.available", update });
  let mac: MacUpdate | null = null;
  const config = {
    apiUrl: __API_URL__,
    appVersion: app.getVersion(),
    os: process.platform,
    arch: process.arch,
  };
  const ports = {
    identity: machine,
    fetch: (url: string, init: RequestInit) => net.fetch(url, init),
  };
  const check = new UpdateCheck(config, ports, (update) => {
    announce(update);
    mac?.found(update);
  });
  if (channel !== "dev")
    void app.whenReady().then(() => {
      check.start();
      if (updatesItself(process.platform, channel))
        mac = new MacUpdate(electronMacUpdater(__UPDATE_FEED_URL__), announce);
    });
  return {
    current: () => mac?.current() ?? check.current(),
    restart: () => mac?.restart(() => app.quit()),
    quitDismissed: () => mac?.quitDismissed(),
    installOnQuit: () => mac?.installOnQuit() ?? false,
  };
}
