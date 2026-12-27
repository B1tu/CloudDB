import { Plus, RefreshCw } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { listDatabases } from '../../api/databases'
import { DatabaseStatusBadge } from '../../components/StatusBadge'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { buttonClass } from '../../components/ui/buttonClass'
import { Card, StatTile } from '../../components/ui/Card'
import { DataTable, type Column } from '../../components/ui/DataTable'
import { Field } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { Select } from '../../components/ui/Select'
import { EmptyState, ErrorState, LoadingRows } from '../../components/ui/States'
import { useApi } from '../../hooks/useApi'
import { usePolling } from '../../hooks/usePolling'
import { formatDateTime, formatNumber } from '../../lib/format'
import { DATABASE_STATUS, DATABASE_STATUSES, isTransitional } from '../../lib/status'
import type { Database } from '../../types/api'

const COLUMNS: Column<Database>[] = [
  {
    header: 'Tên database',
    className: 'min-w-48',
    cell: (db) => (
      <div>
        <Link
          to={`/databases/${db.id}`}
          className="font-mono font-semibold text-primary wrap-anywhere hover:underline"
        >
          {db.databaseName}
        </Link>
        {db.displayName && <p className="mt-0.5 text-sm text-muted wrap-anywhere">{db.displayName}</p>}
      </div>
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

export function DatabaseListPage() {
  const list = useApi('databases', listDatabases)
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const databases = list.data

  const polling = usePolling(databases?.some((db) => isTransitional(db.status)) ?? false, () => {
    if (!list.pending) list.reload()
  })

  const visible = useMemo(() => {
    const keyword = query.trim().toLowerCase()
    return (databases ?? [])
      .filter((db) => !status || db.status === status)
      .filter(
        (db) =>
          !keyword ||
          db.databaseName.includes(keyword) ||
          db.displayName?.toLowerCase().includes(keyword),
      )
      .toSorted((a, b) => b.id - a.id)
  }, [databases, query, status])

  const count = (test: (db: Database) => boolean) =>
    formatNumber((databases ?? []).filter(test).length)

  const createLink = (
    <Link to="/databases/new" className={buttonClass('primary')}>
      <Plus className="size-4" aria-hidden="true" />
      Tạo database
    </Link>
  )

  function refresh() {
    polling.restart()
    list.reload()
  }

  return (
    <>
      <PageHeader
        title="Database của tôi"
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" loading={list.pending} onClick={refresh}>
              {!list.pending && <RefreshCw className="size-4" aria-hidden="true" />}
              Làm mới
            </Button>
            {createLink}
          </div>
        }
      />

      <div className="space-y-6">
        {databases && list.error && (
          <Alert tone="error" title="Chưa cập nhật được danh sách" live>
            {list.error.message} Dữ liệu bên dưới có thể đã cũ.
          </Alert>
        )}
        {polling.stopped && (
          <Alert tone="warning" title="Một số database vẫn đang xử lý">
            Đã ngừng tự cập nhật sau 2 phút. Bấm Làm mới để kiểm tra, hoặc liên hệ quản trị viên
            nếu trạng thái không đổi.
          </Alert>
        )}

        {databases && databases.length > 0 && (
          <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <StatTile label="Tổng số" value={count(() => true)} />
            <StatTile label="Hoạt động" value={count((db) => db.status === 'ACTIVE')} />
            <StatTile label="Đang xử lý" value={count((db) => isTransitional(db.status))} />
            <StatTile
              label="Cần chú ý"
              value={count((db) => db.status === 'FAILED' || db.status === 'DELETE_FAILED')}
            />
          </dl>
        )}

        <Card>
          {!databases ? (
            list.error && !list.pending ? (
              <ErrorState error={list.error} onRetry={list.reload} />
            ) : (
              <LoadingRows />
            )
          ) : databases.length === 0 ? (
            <EmptyState title="Bạn chưa có database nào" action={createLink}>
              Tạo database đầu tiên để nhận tài khoản kết nối PostgreSQL.
            </EmptyState>
          ) : (
            <>
              <div className="grid gap-4 border-b border-border p-5 sm:grid-cols-[1fr_14rem]">
                <Field
                  type="search"
                  label="Tìm kiếm"
                  placeholder="Tìm theo tên"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
                <Select
                  label="Trạng thái"
                  value={status}
                  options={STATUS_OPTIONS}
                  onChange={setStatus}
                />
              </div>
              {visible.length > 0 ? (
                <DataTable
                  caption="Danh sách database của bạn"
                  columns={COLUMNS}
                  rows={visible}
                  rowKey={(db) => db.id}
                />
              ) : (
                <EmptyState
                  title="Không có database phù hợp"
                  action={
                    <Button
                      variant="secondary"
                      onClick={() => {
                        setQuery('')
                        setStatus('')
                      }}
                    >
                      Xóa bộ lọc
                    </Button>
                  }
                />
              )}
            </>
          )}
        </Card>
        {databases && databases.length > 0 && (
          <p className="text-xs text-muted">Thời gian hiển thị theo giờ máy chủ.</p>
        )}
      </div>
    </>
  )
}
