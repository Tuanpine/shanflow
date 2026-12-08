// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app, net } from "electron";
import type { AgentEvent, AvailableUpdate } from "@shared/protocol";
import type { MachineIdentity } from "../ports";
import { UpdateCheck } from "../updates/update-check";
import { UrgentWatch } from "../updates/urgent-watch";
import { SelfUpdate, updatesItself, type Updater } from "../updates/self-update";
import { electronMacUpdater } from "../updates/electron-mac-updater";
import { electronWinUpdater } from "../updates/electron-win-updater";
import { checkOutcome, type CheckOutcome } from "../updates/update-dialog";
import { logger } from "../platform/logger";
import { appChannel } from "./app-channel";

const log = logger("updates");

export interface AppUpdates {
  current(): AvailableUpdate | null;
  restart(): void;
  quitDismissed(): void;
  installOnQuit(): boolean;
  checkNow(): Promise<CheckOutcome>;
}

const platformUpdater = (): Updater =>
  process.platform === "win32"
    ? electronWinUpdater(__UPDATE_FEED_URL__, __UPDATE_PUBLIC_KEY__)
    : electronMacUpdater(__UPDATE_FEED_URL__);

export function wireUpdates(
  machine: MachineIdentity,
  emit: (event: AgentEvent) => void,
): AppUpdates {
  const channel = appChannel();
  const announce = (update: AvailableUpdate): void =>
    emit({ type: "update.available", update });
  let selfUpdate: SelfUpdate | null = null;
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
    if (selfUpdate) selfUpdate.found(update);
    else announce(update);
  });
  if (channel !== "dev")
    void app.whenReady().then(() => {
      if (updatesItself(process.platform, channel))
        selfUpdate = new SelfUpdate(platformUpdater(), announce);
      check.start();
      const manifest = `${__UPDATE_FEED_URL__.replace(/\/*$/, "/")}release.json`;
      new UrgentWatch({ manifestUrl: manifest, running: config.appVersion, fetch: ports.fetch }, check).start();
    });
  const checkNow = async (): Promise<CheckOutcome> => {
    if (selfUpdate?.current()) return checkOutcome(null, selfUpdate);
    try {
      return checkOutcome(await check.checkNow(), selfUpdate);
    } catch (err) {
      log.info("the update check asked from the menu failed", err);
      return { kind: "failed" };
    }
  };
  return {
    checkNow,
    current: () => (selfUpdate ? selfUpdate.shown() : check.current()),
    restart: () => selfUpdate?.restart(() => app.quit()),
    quitDismissed: () => selfUpdate?.quitDismissed(),
    installOnQuit: () => selfUpdate?.installOnQuit() ?? false,
  };
}
