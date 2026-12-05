// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import type { ThreadItem } from '../../../store'
import { MdImage } from '../prose/MdImage'

type Generated = { id: string; alt: string } & ({ path: string } | { src: string })

export function generatedImages(items: ThreadItem[]): Generated[] {
  return items.flatMap((it): Generated[] => {
    if (it.role !== 'action' || it.card.tool !== 'ImageGeneration' || it.card.status !== 'done') return []
    const alt = it.card.subtitle
    if (it.output) return [{ id: it.id, alt, path: it.output }]
    const src = it.card.images?.[0]
    return src ? [{ id: it.id, alt, src }] : []
  })
}

export function TurnImages({ items }: { items: ThreadItem[] }) {
  const images = generatedImages(items)
  if (!images.length) return null
  return (
    <div className="turn-images">
      {images.map((img) =>
        'path' in img ? (
          <MdImage key={img.id} src={img.path} alt={img.alt} />
        ) : (
          <img key={img.id} className="md-img" src={img.src} alt={img.alt} />
        )
      )}
    </div>
  )
}
