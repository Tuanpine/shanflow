// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { load } from 'js-yaml'
import type { Plugin } from 'vite'

export function yamlPlugin(): Plugin {
  return {
    name: 'prompt-yaml-as-object',
    transform(code, id) {
      const path = id.split('?')[0] ?? id
      if (!path.endsWith('.yaml') && !path.endsWith('.yml')) return null
      return { code: `export default ${JSON.stringify(load(code))}`, map: null }
    }
  }
}
