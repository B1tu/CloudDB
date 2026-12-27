import { RefreshCw } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { getAdminDatabase, getUser } from '../../api/admin'
import { DatabaseSize } from '../../components/DatabaseSize'
import { DatabaseStatusBadge } from '../../components/StatusBadge'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card, DetailList } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { ErrorState, LoadingRows } from '../../components/ui/States'
import { useApi } from '../../hooks/useApi'
import { formatDateTime } from '../../lib/format'
import { parseId } from '../../lib/validation'
import { NotFoundPage } from '../public/MessagePages'

export function AdminDatabaseDetailPage() {
  const id = parseId(useParams().id)
  return id === null ? <NotFoundPage /> : <AdminDatabaseDetail key={id} id={id} />
}

/** API chỉ trả ownerId; tên chủ sở hữu tải thêm, lỗi thì vẫn còn liên kết theo ID. */
function Owner({ id }: { id: number }) {
  const { data } = useApi(`user:${id}`, (signal) => getUser(id, signal))
  return (
    <>
      <Link
        to={`/admin/users/${id}`}
        className="font-semibold text-primary underline underline-offset-2"
      >
        {data?.fullName ?? `ID ${id}`}
      </Link>
      {data && <span className="block text-muted">{data.email}</span>}
    </>
  )
}

function AdminDatabaseDetail({ id }: { id: number }) {
  const { data: db, error, pending, reload } = useApi(`admin-database:${id}`, (signal) =>
    getAdminDatabase(id, signal),
  )
  const back = { to: '/admin/databases', label: 'Database hệ thống' }

  if (!db) {
    return (
      <>
        <PageHeader title="Chi tiết database" back={back} />
        <Card>
          {error && !pending ? <ErrorState error={error} onRetry={reload} /> : <LoadingRows />}
        </Card>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={db.databaseName}
        mono
        back={back}
        description={<DatabaseStatusBadge status={db.status} />}
        action={
          <Button variant="secondary" loading={pending} onClick={reload}>
            {!pending && <RefreshCw className="size-4" aria-hidden="true" />}
            Làm mới
          </Button>
        }
      />
      <div className="space-y-6">
        {error && !pending && (
          <Alert tone="error" title="Chưa cập nhật được thông tin" live>
            {error.message} Dữ liệu bên dưới có thể đã cũ.
          </Alert>
        )}
        <Alert>
          Quản trị viên chỉ xem được thông tin. Đặt lại mật khẩu và xóa do chủ sở hữu thực hiện.
        </Alert>
        <Card title="Thông tin">
          <DetailList
            items={[
              { label: 'ID', value: <span className="font-mono">{db.id}</span> },
              { label: 'Tên hiển thị', value: db.displayName || '—' },
              { label: 'Chủ sở hữu', value: <Owner id={db.ownerId} /> },
              { label: 'Dung lượng', value: <DatabaseSize id={db.id} status={db.status} /> },
              { label: 'Ngày tạo (giờ máy chủ)', value: formatDateTime(db.createdAt) },
              { label: 'Cập nhật (giờ máy chủ)', value: formatDateTime(db.updatedAt) },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
