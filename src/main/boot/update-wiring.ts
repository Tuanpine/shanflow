// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { app, net } from "electron";
import type { AgentEvent } from "@shared/protocol";
import type { MachineIdentity } from "../ports";
import { UpdateCheck } from "../updates/update-check";
import { appChannel } from "./app-channel";

export function wireUpdateCheck(
  machine: MachineIdentity,
  emit: (event: AgentEvent) => void,
): UpdateCheck {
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
  const check = new UpdateCheck(config, ports, (update) =>
    emit({ type: "update.available", update }),
  );
  if (appChannel() !== "dev") void app.whenReady().then(() => check.start());
  return check;
}
