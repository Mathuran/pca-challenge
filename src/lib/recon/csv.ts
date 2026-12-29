export interface CsvRow {
  line: number
  raw: string
  cells: string[]
}

const CELL = /("(?:[^"]|"")*"|[^",]*)(,|$)/uy

function splitCells(raw: string): string[] | null {
  const cells: string[] = []
  CELL.lastIndex = 0
  for (;;) {
    const match = CELL.exec(raw)
    if (!match) {
      return null
    }
    const [, cell = '', separator = ''] = match
    cells.push(cell.startsWith('"') ? cell.slice(1, -1).replaceAll('""', '"') : cell)
    if (separator === '') {
      return cells
    }
  }
}

export function readCsv(text: string): { rows: CsvRow[]; problems: string[] } {
  const rows: CsvRow[] = []
  const problems: string[] = []
  for (const [index, raw] of text
    .replace(/^\uFEFF/u, '')
    .split(/\r?\n/u)
    .entries()) {
    if (raw.trim() !== '') {
      const cells = splitCells(raw)
      if (cells) {
        rows.push({ line: index + 1, raw, cells })
      } else {
        problems.push(`Line ${index + 1}: the quotes do not close`)
      }
    }
  }
  return { rows, problems }
}
