// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { autoUpdater as squirrel } from "electron";
import { MacUpdater as ElectronMacUpdater } from "electron-updater";
import type { Updater } from "./self-update";
import { prepareUpdater } from "./updater-setup";

export function electronMacUpdater(feedUrl: string): Updater {
  const updater = new ElectronMacUpdater();
  prepareUpdater(updater, feedUrl);
  let downloaded = "";
  updater.on("update-downloaded", (info) => (downloaded = info.version));
  return {
    download: () => updater.checkForUpdates().then((r) => r?.downloadPromise),
    onReady: (listener) =>
      squirrel.on("update-downloaded", () => listener(downloaded)),
    onError: (listener) => updater.on("error", listener),
    install: () => {
      updater.quitAndInstall();
      return true;
    },
  };
}
