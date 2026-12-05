// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { memo, useId } from 'react'
import { useStore } from '../../../store'

export const PresenceDot = memo(function PresenceDot({ off }: { off?: boolean | undefined }) {
  const uid = useId().replace(/[^a-zA-Z0-9-]/g, '')
  const heartId = `dot-heart-${uid}`
  const markId = `dot-mark-${uid}`
  return (
    <svg className={`presence-dot${off ? ' off' : ''}`} viewBox="0 0 128 128" aria-hidden="true">
      <defs>
        <mask id={markId} maskUnits="userSpaceOnUse" x="0" y="0" width="128" height="128">
          <rect width="128" height="128" fill="#fff" />
          <path
            d="M10 64 L34 64 C43 64 45 48 52 48 C61 48 67 80 76 80 C83 80 85 64 94 64 L118 64"
            fill="none"
            stroke="#000"
            strokeWidth={12}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </mask>
        <radialGradient id={heartId} cx="50%" cy="47%" r="70%">
          <stop offset="0%" stopColor="var(--dot-hot)" />
          <stop offset="58%" stopColor="var(--dot-mid)" />
          <stop offset="100%" stopColor="var(--dot-rim)" />
        </radialGradient>
      </defs>
      <circle className="disc" cx="64" cy="64" r="46" fill={`url(#${heartId})`} mask={`url(#${markId})`} />
    </svg>
  )
})

function Glide({ off }: { off: boolean }) {
  return (
    <svg className={`pres-glide${off ? ' off' : ''}`} viewBox="0 0 22 22" aria-hidden="true">
      <circle r="2.1" />
      <circle r="2.1" />
      <circle r="2.1" />
      <circle r="2.1" />
    </svg>
  )
}

export function PresenceMark({ moving }: { moving: boolean }) {
  const animated = useStore((s) => s.statusMark !== 'still')
  return (
    <span className="pres-mark">
      {animated && <Glide off={!moving} />}
      <PresenceDot off={animated && moving} />
    </span>
  )
}
