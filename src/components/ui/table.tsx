import type { ReactNode } from 'react'

interface Column {
  name: string
  numeric?: boolean
}

interface TableProps {
  label: string
  columns: Column[]
  children: ReactNode
}

export function Table({ label, columns, children }: TableProps) {
  return (
    <div className="overflow-x-auto">
      <table
        aria-label={label}
        className="w-full min-w-xl text-left text-sm [&_tbody_th]:border-t [&_tbody_th]:border-divider [&_tbody_th]:px-2.5 [&_tbody_th]:py-3 [&_tbody_th]:align-top [&_tbody_th]:font-semibold [&_td]:border-t [&_td]:border-divider [&_td]:px-2.5 [&_td]:py-3 [&_td]:align-top"
      >
        <thead className="text-xs text-muted">
          <tr>
            {columns.map(({ name, numeric }) => (
              <th
                key={name}
                scope="col"
                className={`px-2.5 py-2 font-semibold ${numeric === true ? 'text-right' : ''}`}
              >
                {name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  )
}
