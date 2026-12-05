// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useStore } from "../../store";

export function UpdateLink() {
  const update = useStore((s) =>
    s.view === "firstrun" ? null : s.availableUpdate,
  );
  if (!update) return null;
  return (
    <a
      className="tb-btn tb-update"
      href={update.url}
      target="_blank"
      rel="noreferrer"
      data-tip={`ShanFlow ${update.version} · opens shanflow.dev`}
    >
      New version
      <svg className="ext" viewBox="0 0 10 10" aria-hidden="true">
        <path d="M3 2h5v5M8 2 2.5 7.5" />
      </svg>
    </a>
  );
}
