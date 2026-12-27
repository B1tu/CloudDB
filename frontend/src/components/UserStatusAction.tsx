import { Lock, LockOpen } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { changeUserStatus } from '../api/admin'
import { toApiError } from '../api/errors'
import { useAction } from '../hooks/useAction'
import type { Account } from '../types/api'
import { ConfirmDialog } from './ConfirmDialog'
import { Alert } from './ui/Alert'
import { Button } from './ui/Button'

/** Khóa hoặc mở khóa một tài khoản USER. Trang cha chỉ hiển thị khi được phép. */
export function UserStatusAction({
  account,
  onChanged,
}: {
  account: Account
  onChanged: () => void
}) {
  const [open, setOpen] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const locking = account.status === 'ACTIVE'

  const change = useAction(async () => {
    setFailure(null)
    try {
      await changeUserStatus(account.id, locking ? 'DISABLED' : 'ACTIVE')
      toast.success(locking ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.')
      setOpen(false)
      onChanged()
    } catch (cause) {
      const error = toApiError(cause)
      if (error.outcomeUnknown) {
        toast.error('Chưa nhận được phản hồi. Hãy xem trạng thái mới nhất trước khi thử lại.')
        setOpen(false)
        onChanged()
      } else {
        setFailure(error.message)
      }
    }
  })

  return (
    <>
      <Button
        variant={locking ? 'danger' : 'secondary'}
        onClick={() => {
          setFailure(null)
          setOpen(true)
        }}
      >
        {locking ? (
          <Lock className="size-4" aria-hidden="true" />
        ) : (
          <LockOpen className="size-4" aria-hidden="true" />
        )}
        {locking ? 'Khóa tài khoản' : 'Mở khóa'}
      </Button>
      {open && (
        <ConfirmDialog
          title={locking ? 'Khóa tài khoản?' : 'Mở khóa tài khoản?'}
          confirmLabel={locking ? 'Khóa tài khoản' : 'Mở khóa'}
          danger={locking}
          pending={change.pending}
          onConfirm={() => void change.run()}
          onClose={() => setOpen(false)}
        >
          {failure && (
            <Alert tone="error" live>
              {failure}
            </Alert>
          )}
          <p className="wrap-anywhere">
            <strong>{account.fullName}</strong> ({account.email})
          </p>
          {locking ? (
            <>
              <p>Người này sẽ không đăng nhập hay gọi API CloudDB được nữa.</p>
              <Alert tone="warning">
                Khóa tài khoản không ngắt kết nối PostgreSQL. Người này vẫn dùng được database bằng
                mật khẩu đã có.
              </Alert>
            </>
          ) : (
            <p>
              Người này sẽ đăng nhập lại được. Phiên đăng nhập cũ chưa hết hạn cũng dùng lại được.
            </p>
          )}
        </ConfirmDialog>
      )}
    </>
  )
}
