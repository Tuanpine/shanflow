// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
import { useMemo } from 'react'
import type { FileContent } from '@shared/protocol'

const MAX_ROWS = 2000

export function parseDsv(text: string, delim: ',' | '\t'): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const endCell = (): void => {
    row.push(cell.endsWith('\r') ? cell.slice(0, -1) : cell)
    cell = ''
  }
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else quoted = false
      } else cell += ch
    } else if (ch === '"' && cell === '') {
      quoted = true
    } else if (ch === delim) {
      endCell()
    } else if (ch === '\n') {
      endCell()
      rows.push(row)
      row = []
    } else cell += ch
  }
  if (cell !== '' || row.length > 0) {
    endCell()
    rows.push(row)
  }
  return rows
}

export function CsvView({
  content,
  path
}: {
  content: FileContent
  path: string
}): React.JSX.Element {
  const rows = useMemo(
    () => parseDsv(content.text ?? '', /\.tsv$/i.test(path) ? '\t' : ','),
    [content.text, path]
  )
  const [header, ...body] = rows
  const shown = body.slice(0, MAX_ROWS)
  return (
    <div className="fv-pane show fv-csv">
      <table>
        <thead>
          <tr>
            {(header ?? []).map((c, i) => (
              <th key={i}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shown.map((r, i) => (
            <tr key={i}>
              {r.map((c, j) => (
                <td key={j}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {body.length > shown.length && (
        <div className="fv-csv-foot">
          Showing the first {MAX_ROWS.toLocaleString()} of {body.length.toLocaleString()} rows —
          Raw has them all
        </div>
      )}
    </div>
  )
}
