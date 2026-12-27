import { Link } from 'react-router'
import { listAdminDatabases } from '../../api/admin'
import { PagedTable } from '../../components/PagedTable'
import { DatabaseStatusBadge } from '../../components/StatusBadge'
import { Card } from '../../components/ui/Card'
import type { Column } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { Select } from '../../components/ui/Select'
import { useApi } from '../../hooks/useApi'
import { useListParams } from '../../hooks/useListParams'
import { formatDateTime } from '../../lib/format'
import { DATABASE_STATUS, DATABASE_STATUSES } from '../../lib/status'
import { parseId } from '../../lib/validation'
import type { AdminDatabase } from '../../types/api'

const COLUMNS: Column<AdminDatabase>[] = [
  {
    header: 'Tên database',
    className: 'min-w-48',
    cell: (db) => (
      <div>
        <Link
          to={`/admin/databases/${db.id}`}
          className="font-mono font-semibold text-primary wrap-anywhere hover:underline"
        >
          {db.databaseName}
        </Link>
        {db.displayName && <p className="mt-0.5 text-sm text-muted wrap-anywhere">{db.displayName}</p>}
      </div>
    ),
  },
  { header: 'ID', cell: (db) => <span className="font-mono">{db.id}</span> },
  {
    header: 'Chủ sở hữu',
    cell: (db) => (
      <Link
        to={`/admin/users/${db.ownerId}`}
        className="font-medium whitespace-nowrap text-primary underline underline-offset-2"
      >
        ID {db.ownerId}
      </Link>
    ),
  },
  { header: 'Trạng thái', cell: (db) => <DatabaseStatusBadge status={db.status} /> },
  {
    header: 'Ngày tạo',
    className: 'whitespace-nowrap',
    cell: (db) => formatDateTime(db.createdAt),
  },
]

const STATUS_OPTIONS = [
  { value: '', label: 'Tất cả' },
  ...DATABASE_STATUSES.map((status) => ({ value: status, label: DATABASE_STATUS[status].label })),
]

export function AdminDatabaseListPage() {
  const params = useListParams()
  const ownerId = params.text('ownerId')
  const query = {
    q: params.text('q'),
    status: params.choice('status', DATABASE_STATUSES),
    ownerId: parseId(ownerId) ? ownerId : '',
    page: params.page,
    size: params.size,
  }
  const list = useApi(
    `admin-databases:${JSON.stringify(query)}`,
    (signal) => listAdminDatabases(query, signal),
    { keepPrevious: true },
  )

  return (
    <>
      <PageHeader title="Database hệ thống" description="Thời gian hiển thị theo giờ máy chủ." />
      <Card>
        <div className="grid gap-4 border-b border-border p-5 sm:grid-cols-2 lg:grid-cols-[1fr_12rem_14rem]">
          <div className="sm:col-span-2 lg:col-span-1">
            <SearchInput
              label="Tìm kiếm"
              placeholder="Tìm theo tên"
              value={query.q}
              onChange={(value) => params.setText('q', value)}
            />
          </div>
          <SearchInput
            label="ID chủ sở hữu"
            placeholder="Tất cả"
            numeric
            value={query.ownerId}
            onChange={(value) => params.setText('ownerId', value)}
          />
          <Select
            label="Trạng thái"
            value={query.status}
            options={STATUS_OPTIONS}
            onChange={(value) => params.setChoice('status', value)}
          />
        </div>
        <PagedTable caption="Danh sách database" columns={COLUMNS} list={list} params={params} />
      </Card>
    </>
  )
}
