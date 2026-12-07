// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { writeFileSync } from "fs";
import { join } from "path";
import { app } from "electron";
import type { AppUpdater } from "electron-updater";
import { logger } from "../platform/logger";

const log = logger("updates");

export function prepareUpdater(
  updater: AppUpdater,
  feedUrl: string,
  config: Record<string, unknown> = {},
): void {
  const configPath = join(app.getPath("userData"), "app-update.yml");
  writeFileSync(
    configPath,
    JSON.stringify({ updaterCacheDirName: `${app.getName()}-updater`, ...config }),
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
}
