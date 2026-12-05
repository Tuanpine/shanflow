// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Fragment } from 'react'

export const FactGap = ({ space = ' ' }: { space?: string }) => <span className="fact-gap">{space}</span>

export const Dot = () => <span aria-hidden="true">·</span>

export const FactDot = () => (
  <>
    <FactGap />
    <Dot />
    <FactGap />
  </>
)

export function Facts({ text }: { text: string }) {
  return (
    <>
      {text.split(' · ').map((fact, i) => (
        <Fragment key={i}>
          {i > 0 && <FactDot />}
          {fact}
        </Fragment>
      ))}
    </>
  )
}
