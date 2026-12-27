import { KeyRound, RefreshCw, Trash2 } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link, useNavigate, useParams } from 'react-router'
import { deleteDatabase, getDatabase, resetCredentials } from '../../api/databases'
import { toApiError } from '../../api/errors'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { CredentialsDialog } from '../../components/CredentialsDialog'
import { DatabaseSize } from '../../components/DatabaseSize'
import { DatabaseStatusBadge } from '../../components/StatusBadge'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { buttonClass } from '../../components/ui/buttonClass'
import { Card, DetailList } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingRows } from '../../components/ui/States'
import { useAction } from '../../hooks/useAction'
import { useApi } from '../../hooks/useApi'
import { useLeaveGuard } from '../../hooks/useLeaveGuard'
import { usePolling } from '../../hooks/usePolling'
import { formatDateTime } from '../../lib/format'
import { canDelete, canReset, DATABASE_STATUS, isTransitional } from '../../lib/status'
import { parseId } from '../../lib/validation'
import type { ProvisionedDatabase } from '../../types/api'
import { NotFoundPage } from '../public/MessagePages'

const BACK = { to: '/databases', label: 'Database của tôi' }

export function DatabaseDetailPage() {
  const id = parseId(useParams().id)
  return id === null ? <NotFoundPage /> : <DatabaseDetail key={id} id={id} />
}

function DatabaseDetail({ id }: { id: number }) {
  const navigate = useNavigate()
  const detail = useApi(`database:${id}`, (signal) => getDatabase(id, signal))
  const [dialog, setDialog] = useState<'reset' | 'delete' | null>(null)
  const [credentials, setCredentials] = useState<ProvisionedDatabase | null>(null)
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null)
  const [deleteRequested, setDeleteRequested] = useState(false)
  const db = detail.data

  const polling = usePolling(db ? isTransitional(db.status) : false, () => {
    if (!detail.pending) detail.reload()
  })

  function refresh() {
    polling.restart()
    detail.reload()
  }

  const reset = useAction(async () => {
    setFailure(null)
    try {
      setCredentials(await resetCredentials(id))
    } catch (cause) {
      const error = toApiError(cause)
      setFailure(
        error.outcomeUnknown
          ? {
              title: 'Chưa rõ mật khẩu đã đổi hay chưa',
              message: `${error.message} Mật khẩu cũ có thể không còn dùng được. Khi database hoạt động trở lại, hãy đặt lại mật khẩu lần nữa.`,
            }
          : { title: 'Chưa đặt lại được mật khẩu', message: error.message },
      )
    }
    setDialog(null)
    detail.reload()
  })

  const remove = useAction(async () => {
    setFailure(null)
    setDeleteRequested(true)
    try {
      await deleteDatabase(id)
    } catch (cause) {
      const error = toApiError(cause)
      if (error.status !== 404) {
        setFailure(
          error.outcomeUnknown
            ? {
                title: 'Chưa rõ database đã xóa hay chưa',
                message: `${error.message} Trạng thái mới nhất hiển thị bên dưới.`,
              }
            : { title: 'Chưa xóa được database', message: error.message },
        )
        setDialog(null)
        detail.reload()
        return
      }
    }
    toast.success('Đã xóa database.')
    await navigate('/databases', { replace: true })
  })

  useLeaveGuard(reset.pending || credentials !== null)

  if (!db) {
    if (detail.error?.status === 404) {
      return (
        <>
          <PageHeader title={deleteRequested ? 'Đã xóa database' : 'Không tìm thấy'} back={BACK} />
          <Card>
            <EmptyState
              title={deleteRequested ? 'Database này đã được xóa' : 'Không tìm thấy database'}
              action={
                <Link to="/databases" className={buttonClass('secondary')}>
                  Về danh sách
                </Link>
              }
            >
              {!deleteRequested && 'Database không tồn tại hoặc không thuộc tài khoản của bạn.'}
            </EmptyState>
          </Card>
        </>
      )
    }
    return (
      <>
        <PageHeader title="Chi tiết database" back={BACK} />
        <Card>
          {detail.error && !detail.pending ? (
            <ErrorState error={detail.error} onRetry={detail.reload} />
          ) : (
            <LoadingRows />
          )}
        </Card>
      </>
    )
  }

  const status = DATABASE_STATUS[db.status]
  const deletable = canDelete(db.status)

  return (
    <>
      <PageHeader
        title={db.databaseName}
        mono
        back={BACK}
        description={
          <div className="flex flex-wrap items-center gap-3">
            <DatabaseStatusBadge status={db.status} />
            {db.displayName && <span className="wrap-anywhere">{db.displayName}</span>}
          </div>
        }
        action={
          <Button variant="secondary" loading={detail.pending} onClick={refresh}>
            {!detail.pending && <RefreshCw className="size-4" aria-hidden="true" />}
            Làm mới
          </Button>
        }
      />

      <div className="space-y-6">
        {failure && (
          <Alert tone="error" title={failure.title} live focusOnMount>
            {failure.message}
          </Alert>
        )}
        {detail.error && !detail.pending && (
          <Alert tone="error" title="Chưa cập nhật được thông tin" live>
            {detail.error.message} Dữ liệu bên dưới có thể đã cũ.
          </Alert>
        )}
        {db.status !== 'ACTIVE' && status && (
          <Alert
            tone={isTransitional(db.status) ? 'info' : 'warning'}
            title={`${status.label} · ID ${db.id}`}
          >
            {status.description}
            {polling.stopped &&
              ' Đã ngừng tự cập nhật sau 2 phút. Bấm Làm mới để kiểm tra, hoặc liên hệ quản trị viên nếu trạng thái không đổi.'}
          </Alert>
        )}

        <Card title="Thông tin">
          <DetailList
            items={[
              { label: 'ID', value: <span className="font-mono">{db.id}</span> },
              {
                label: 'Username PostgreSQL',
                value: db.username ? (
                  <span className="font-mono">{db.username}</span>
                ) : (
                  <span className="text-muted">Chưa được cấp</span>
                ),
              },
              { label: 'Dung lượng', value: <DatabaseSize id={db.id} status={db.status} /> },
              { label: 'Ngày tạo (giờ máy chủ)', value: formatDateTime(db.createdAt) },
              { label: 'Cập nhật (giờ máy chủ)', value: formatDateTime(db.updatedAt) },
            ]}
          />
          <p className="border-t border-border px-5 py-4 text-sm leading-relaxed text-muted">
            Host <code>clouddb-b1tu.duckdns.org</code> · Port <code>5432</code> · SSL <code>verify-full</code>
          <br />
          Dùng tên database làm Maintenance database trong pgAdmin. Cần quản trị viên duyệt IP công cộng và cấu hình chứng chỉ CA tin cậy. Tối đa 5 kết nối đồng thời cho mỗi tài khoản PostgreSQL.
        </p>
        </Card>

        {canReset(db.status) && (
          <Card title="Mật khẩu kết nối">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-relaxed text-muted">
                CloudDB không lưu mật khẩu. Nếu bạn mất mật khẩu, hãy đặt lại để nhận mật khẩu mới.
              </p>
              <Button variant="secondary" className="shrink-0" onClick={() => setDialog('reset')}>
                <KeyRound className="size-4" aria-hidden="true" />
                Đặt lại mật khẩu
              </Button>
            </div>
          </Card>
        )}

        {deletable && (
          <Card title="Xóa database">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm leading-relaxed text-muted">
                Toàn bộ dữ liệu bị xóa vĩnh viễn và không khôi phục được. Hãy ngắt mọi kết nối trước
                khi xóa.
              </p>
              <Button variant="danger" className="shrink-0" onClick={() => setDialog('delete')}>
                <Trash2 className="size-4" aria-hidden="true" />
                {db.status === 'DELETE_FAILED' ? 'Thử xóa lại' : 'Xóa database'}
              </Button>
            </div>
          </Card>
        )}
      </div>

      {dialog === 'reset' && (
        <ConfirmDialog
          title="Đặt lại mật khẩu?"
          confirmLabel="Đặt lại mật khẩu"
          pending={reset.pending}
          onConfirm={() => void reset.run()}
          onClose={() => setDialog(null)}
        >
          <p>
            Mật khẩu hiện tại của{' '}
            <code className="font-mono font-semibold break-all">{db.databaseName}</code> sẽ ngừng
            dùng được. Ứng dụng đang dùng mật khẩu cũ cần được cập nhật.
          </p>
          <p>Mật khẩu mới chỉ hiện một lần. Hãy giữ trang này mở đến khi nhận được.</p>
        </ConfirmDialog>
      )}
      {dialog === 'delete' && (
        <ConfirmDialog
          title="Xóa database?"
          confirmLabel="Xóa vĩnh viễn"
          danger
          pending={remove.pending}
          typeToConfirm={db.databaseName}
          onConfirm={() => void remove.run()}
          onClose={() => setDialog(null)}
        >
          <p>Toàn bộ dữ liệu và tài khoản kết nối sẽ bị xóa. Thao tác này không hoàn tác được.</p>
        </ConfirmDialog>
      )}
      {credentials && (
        <CredentialsDialog
          title="Mật khẩu mới"
          credentials={credentials}
          onClose={() => setCredentials(null)}
        />
      )}
    </>
  )
}
