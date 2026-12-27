import { Link, useParams } from 'react-router'
import { getUser } from '../../api/admin'
import { useAuth } from '../../auth/context'
import { AccountStatusBadge } from '../../components/StatusBadge'
import { UserStatusAction } from '../../components/UserStatusAction'
import { Alert } from '../../components/ui/Alert'
import { Card, DetailList } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { ErrorState, LoadingRows } from '../../components/ui/States'
import { useApi } from '../../hooks/useApi'
import { formatDateTime } from '../../lib/format'
import { parseId } from '../../lib/validation'
import { NotFoundPage } from '../public/MessagePages'

export function UserDetailPage() {
  const id = parseId(useParams().id)
  return id === null ? <NotFoundPage /> : <UserDetail key={id} id={id} />
}

function UserDetail({ id }: { id: number }) {
  const { user } = useAuth()
  const { data: account, error, pending, reload } = useApi(`user:${id}`, (signal) =>
    getUser(id, signal),
  )
  const back = { to: '/admin/users', label: 'Tài khoản' }

  if (!account) {
    return (
      <>
        <PageHeader title="Chi tiết tài khoản" back={back} />
        <Card>
          {error && !pending ? <ErrorState error={error} onRetry={reload} /> : <LoadingRows />}
        </Card>
      </>
    )
  }

  const isSelf = account.id === user?.id
  const editable = !isSelf && account.role === 'USER'

  return (
    <>
      <PageHeader
        title={account.fullName}
        back={back}
        description={<AccountStatusBadge status={account.status} />}
        action={editable && <UserStatusAction account={account} onChanged={reload} />}
      />
      <div className="space-y-6">
        {error && !pending && (
          <Alert tone="error" title="Chưa cập nhật được thông tin" live>
            {error.message} Dữ liệu bên dưới có thể đã cũ.
          </Alert>
        )}
        {!editable && (
          <Alert>
            {isSelf
              ? 'Đây là tài khoản của bạn. Bạn không thể tự khóa.'
              : 'Không thể khóa tài khoản quản trị viên.'}
          </Alert>
        )}
        <Card title="Thông tin">
          <DetailList
            items={[
              { label: 'ID', value: <span className="font-mono">{account.id}</span> },
              { label: 'Email', value: account.email },
              { label: 'Vai trò', value: account.role },
              { label: 'Ngày tạo (giờ máy chủ)', value: formatDateTime(account.createdAt) },
              { label: 'Cập nhật (giờ máy chủ)', value: formatDateTime(account.updatedAt) },
              {
                label: 'Database',
                value: (
                  <Link
                    to={`/admin/databases?ownerId=${account.id}`}
                    className="font-semibold text-primary underline underline-offset-2"
                  >
                    Xem database của tài khoản này
                  </Link>
                ),
              },
            ]}
          />
        </Card>
      </div>
    </>
  )
}
