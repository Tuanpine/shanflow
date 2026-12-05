// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
const CSP_BASE =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; " +
  "base-uri 'none'; form-action 'none'"

const CSP_SCRIPT_SRC = "script-src 'unsafe-inline'"

export interface SandboxedSrcDoc {
  srcDoc: string
  sandbox: string
}

export function buildSandboxedSrcDoc(html: string, opts: { scripts: boolean }): SandboxedSrcDoc {
  const csp = opts.scripts ? `${CSP_BASE}; ${CSP_SCRIPT_SRC}` : CSP_BASE
  const meta = `<meta http-equiv="Content-Security-Policy" content="${csp}">`
  return {
    srcDoc: meta + html,
    sandbox: opts.scripts ? 'allow-scripts' : ''
  }
}
