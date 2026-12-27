import type { Key, ReactNode } from 'react'

export interface Column<T> {
  header: string
  cell: (row: T) => ReactNode
  className?: string
}

interface DataTableProps<T> {
  caption: string
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => Key
  /** Đang tải trang kế tiếp: giữ dữ liệu cũ nhưng làm mờ. */
  busy?: boolean
}

/** Bảng trên màn hình rộng, danh sách thẻ trên điện thoại. Cột đầu là tiêu đề của thẻ. */
export function DataTable<T>({ caption, columns, rows, rowKey, busy }: DataTableProps<T>) {
  const [first, ...rest] = columns
  return (
    <div aria-busy={busy || undefined} className={busy ? 'opacity-60 transition-opacity' : ''}>
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="border-b border-border bg-slate-50 text-xs text-muted">
            <tr>
              {columns.map((column) => (
                <th key={column.header} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap first:pl-5 last:pr-5">
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map((row) => (
              <tr key={rowKey(row)} className="hover:bg-slate-50">
                {columns.map((column) => (
                  <td key={column.header} className={`px-4 py-3 align-middle first:pl-5 last:pr-5 ${column.className ?? ''}`}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul aria-label={caption} className="divide-y divide-border md:hidden">
        {rows.map((row) => (
          <li key={rowKey(row)} className="space-y-3 px-5 py-4">
            <div>{first.cell(row)}</div>
            <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2 text-sm">
              {rest.map((column) => (
                <div key={column.header} className="contents">
                  <dt className="text-muted">{column.header}</dt>
                  <dd className="min-w-0 justify-self-end text-right wrap-anywhere">
                    {column.cell(row)}
                  </dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </div>
  )
}
