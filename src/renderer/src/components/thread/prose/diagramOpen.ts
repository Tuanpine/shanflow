// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { createContext, useContext } from 'react'
import { diagramDoc, diagramName } from './inlineDoc'

export const ExpandDiagramContext = createContext<((chart: string) => void) | null>(null)

export function useExpandDiagram(): ((chart: string) => void) | null {
  return useContext(ExpandDiagramContext)
}

export function openDiagramWindow(chart: string): void {
  void window.api.openFileViewer({ path: diagramName(chart), inline: diagramDoc(chart) })
}
