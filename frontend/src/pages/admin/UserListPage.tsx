import { Link } from 'react-router'
import { listUsers } from '../../api/admin'
import { PagedTable } from '../../components/PagedTable'
import { AccountStatusBadge } from '../../components/StatusBadge'
import { Card } from '../../components/ui/Card'
import type { Column } from '../../components/ui/DataTable'
import { PageHeader } from '../../components/ui/PageHeader'
import { SearchInput } from '../../components/ui/SearchInput'
import { Select } from '../../components/ui/Select'
import { useApi } from '../../hooks/useApi'
import { useListParams } from '../../hooks/useListParams'
import { formatDateTime } from '../../lib/format'
import type { Account } from '../../types/api'

const COLUMNS: Column<Account>[] = [
  {
    header: 'Tài khoản',
    className: 'min-w-48',
    cell: (account) => (
      <div>
        <Link
          to={`/admin/users/${account.id}`}
          className="font-semibold text-primary wrap-anywhere hover:underline"
        >
          {account.fullName}
        </Link>
        <p className="mt-0.5 text-sm text-muted wrap-anywhere">{account.email}</p>
      </div>
    ),
  },
  { header: 'ID', cell: (account) => <span className="font-mono">{account.id}</span> },
  { header: 'Vai trò', cell: (account) => account.role },
  { header: 'Trạng thái', cell: (account) => <AccountStatusBadge status={account.status} /> },
  {
    header: 'Ngày tạo',
    className: 'whitespace-nowrap',
    cell: (account) => formatDateTime(account.createdAt),
  },
]

export function UserListPage() {
  const params = useListParams()
  const query = {
    q: params.text('q'),
    role: params.choice('role', ['USER', 'ADMIN']),
    status: params.choice('status', ['ACTIVE', 'DISABLED']),
    page: params.page,
    size: params.size,
  }
  const list = useApi(`users:${JSON.stringify(query)}`, (signal) => listUsers(query, signal), {
    keepPrevious: true,
  })

  return (
    <>
      <PageHeader title="Tài khoản" description="Thời gian hiển thị theo giờ máy chủ." />
      <Card>
        <div className="grid gap-4 border-b border-border p-5 sm:grid-cols-2 lg:grid-cols-[1fr_12rem_12rem]">
          <div className="sm:col-span-2 lg:col-span-1">
            <SearchInput
              label="Tìm kiếm"
              placeholder="Họ tên hoặc email"
              value={query.q}
              onChange={(value) => params.setText('q', value)}
            />
          </div>
          <Select
            label="Vai trò"
            value={query.role}
            onChange={(value) => params.setChoice('role', value)}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'USER', label: 'USER' },
              { value: 'ADMIN', label: 'ADMIN' },
            ]}
          />
          <Select
            label="Trạng thái"
            value={query.status}
            onChange={(value) => params.setChoice('status', value)}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'ACTIVE', label: 'Hoạt động' },
              { value: 'DISABLED', label: 'Đã khóa' },
            ]}
          />
        </div>
        <PagedTable caption="Danh sách tài khoản" columns={COLUMNS} list={list} params={params} />
      </Card>
    </>
  )
}
