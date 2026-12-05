// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { trace } from './lib/trace'

const log = trace('app')

export class ErrorBoundary extends Component<
  { children: ReactNode; onReset?: () => void },
  { error: Error | null }
> {
  override state: { error: Error | null } = { error: null }

  static getDerivedStateFromError(error: Error) {
    return { error }
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('thread render fault:', error, info.componentStack)
    log.error('render-fault', error?.message ?? String(error))
  }

  private reset = () => {
    this.props.onReset?.()
    this.setState({ error: null })
  }

  override render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="render-fault">
        <p>Something went wrong displaying this view.</p>
        <button onClick={this.reset}>Try again</button>
      </div>
    )
  }
}
