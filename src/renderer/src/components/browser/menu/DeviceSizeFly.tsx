// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { BROWSER_VIEWPORTS, type BrowserPage, type BrowserViewportPreset } from '@shared/protocol'
import { useStore } from '../state/bound'
import { presetOf, sizeLabel } from '../PageSize'
import { Flyout } from './Flyout'
import { CheckGlyph } from './menuIcons'

const PRESETS: { preset: BrowserViewportPreset; name: string }[] = [
  { preset: 'mobile', name: 'Phone' },
  { preset: 'tablet', name: 'Tablet' },
  { preset: 'desktop', name: 'Laptop' }
]

export function DeviceSizeFly(props: { page: BrowserPage; held: string | null; close: () => void }): React.JSX.Element {
  const { page, held, close } = props
  const setViewport = useStore((s) => s.setBrowserViewport)
  const { viewport } = page
  const current = viewport && presetOf(viewport)
  const pick = (preset: BrowserViewportPreset | null) => () => {
    close()
    setViewport(page.id, preset)
  }
  const name = !viewport ? 'Fit' : (PRESETS.find((p) => p.preset === current)?.name ?? 'Custom')
  return (
    <Flyout label="Device size" right={name} held={held}>
      <SizeItem label="Fit the panel" checked={!viewport} onClick={pick(null)} />
      {PRESETS.map(({ preset, name: label }) => (
        <SizeItem key={preset} label={label} size={sizeLabel(BROWSER_VIEWPORTS[preset])} checked={current === preset} onClick={pick(preset)} />
      ))}
      {viewport && !current && <SizeItem label="Custom" size={sizeLabel(viewport)} checked onClick={close} />}
    </Flyout>
  )
}

function SizeItem(props: { label: string; size?: string; checked: boolean; onClick: () => void }): React.JSX.Element {
  const { label, size, checked, onClick } = props
  return (
    <button className={`mi${checked ? ' cur' : ''}`} role="menuitemradio" aria-checked={checked} onClick={onClick}>
      <span className="ck">
        <CheckGlyph />
      </span>
      {label}
      {size && <span className="r">{size}</span>}
    </button>
  )
}
