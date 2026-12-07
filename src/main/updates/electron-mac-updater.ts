// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { writeFileSync } from "fs";
import { join } from "path";
import { app, autoUpdater as squirrel } from "electron";
import { MacUpdater as ElectronMacUpdater } from "electron-updater";
import { logger } from "../platform/logger";
import type { MacUpdater } from "./mac-update";

const log = logger("updates");

export function electronMacUpdater(feedUrl: string): MacUpdater {
  const updater = new ElectronMacUpdater();
  const configPath = join(app.getPath("userData"), "app-update.yml");
  writeFileSync(
    configPath,
    JSON.stringify({ updaterCacheDirName: `${app.getName()}-updater` }),
  );
  updater.updateConfigPath = configPath;
  updater.setFeedURL({ provider: "generic", url: feedUrl });
  updater.logger = {
    info: (message) => log.info(message),
    warn: (message) => log.info(message),
    error: (message) => log.info(message),
  };
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.disableDifferentialDownload = true;
  let downloaded = "";
  updater.on("update-downloaded", (info) => (downloaded = info.version));
  return {
    download: () => updater.checkForUpdates().then((r) => r?.downloadPromise),
    onReady: (listener) =>
      squirrel.on("update-downloaded", () => listener(downloaded)),
    onError: (listener) => updater.on("error", listener),
    install: () => updater.quitAndInstall(),
  };
}
