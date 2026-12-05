// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { Session } from '@shared/protocol'
import { Folders } from '../icons'
import { folderName } from '../composer/folder-name'
import { folderParent } from '../composer/folders'
import type { OpenCtl } from './DetailsLists'

export function AddedFolderRows({ session, ctl }: { session: Session; ctl: OpenCtl }) {
  return session.extraDirs?.map((dir) => (
    <button
      key={dir}
      type="button"
      className="dtl-row"
      data-tip={dir}
      aria-haspopup="dialog"
      aria-expanded={ctl.isOpen(`dir:${dir}`)}
      onClick={(e) => ctl.toggle(`dir:${dir}`, e.currentTarget)}
    >
      <Folders className="g" />
      <span className="t">{folderName(dir)}</span>
      <span className="end">
        <span className="t path">{folderParent(dir)}</span>
      </span>
    </button>
  ))
}
