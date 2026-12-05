// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Image } from '../../icons'
import { openFileFromEvent, openInlineFromEvent } from '../../lib/openFile'
import { leafName } from '../../lib/uniqueSuffix'
import { imageDoc, imageName } from './inlineDoc'
import { openTargetProps } from './openTarget'
import { useLocalImage } from './useLocalImage'

export function InlineImage({ path, src }: { path?: string; src?: string }) {
  const loaded = useLocalImage(src ? undefined : path)
  const url = src ?? loaded
  const name = (path && leafName(path)) || 'image'
  if (!url)
    return (
      <span className="img-ref">
        <Image /> {name}
      </span>
    )
  const open = (e: { metaKey: boolean; ctrlKey: boolean }): void => {
    if (path) openFileFromEvent(e, path)
    else openInlineFromEvent(e, imageName(url), imageDoc(url))
  }
  return <img className="msg-img" src={url} alt={name} {...openTargetProps(name, open)} onClick={open} />
}
