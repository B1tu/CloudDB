import { Check, Copy, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'
import type { ProvisionedDatabase } from '../types/api'
import { Alert } from './ui/Alert'
import { Button } from './ui/Button'
import { Dialog } from './ui/Dialog'

function CopyRow({ label, value, secret }: { label: string; value: string; secret?: boolean }) {
  const [visible, setVisible] = useState(!secret)
  const [copy, setCopy] = useState<'idle' | 'done' | 'failed'>('idle')

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value)
      setCopy('done')
    } catch {
      setCopy('failed')
      setVisible(true)
    }
  }

  const iconButton =
    'flex size-11 shrink-0 items-center justify-center rounded-lg border border-control text-muted hover:bg-slate-100'

  return (
    <div>
      <dt className="text-sm font-semibold">{label}</dt>
      <dd className="mt-1.5 flex items-start gap-2">
        <code className="flex min-h-11 min-w-0 flex-1 items-center rounded-lg bg-slate-100 px-3 py-2 font-mono text-sm break-all select-all">
          {visible ? value : '••••••••••••'}
        </code>
        {secret && (
          <button
            type="button"
            className={iconButton}
            onClick={() => setVisible((current) => !current)}
            aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
          >
            {visible ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
          </button>
        )}
        <button
          type="button"
          className={iconButton}
          onClick={handleCopy}
          aria-label={`Sao chép ${label.toLowerCase()}`}
        >
          {copy === 'done' ? <Check className="size-5 text-primary" /> : <Copy className="size-5" />}
        </button>
      </dd>
      <dd role="status" className="text-xs text-muted">
        {copy === 'done' && 'Đã sao chép.'}
        {copy === 'failed' && 'Trình duyệt chặn sao chép. Hãy chọn và sao chép thủ công.'}
      </dd>
    </div>
  )
}

interface CredentialsDialogProps {
  credentials: ProvisionedDatabase
  title: string
  onClose: () => void
}

/** Mật khẩu chỉ nằm trong state của trang cha và biến mất khi đóng. Trang cha giữ useLeaveGuard. */
export function CredentialsDialog({ credentials, title, onClose }: CredentialsDialogProps) {
  const [saved, setSaved] = useState(false)

  return (
    <Dialog
      title={title}
      dismissible={false}
      footer={
        <Button disabled={!saved} onClick={onClose}>
          Đóng
        </Button>
      }
    >
      <div className="space-y-4">
        <Alert tone="warning" title="Mật khẩu chỉ hiển thị một lần">
          Hãy lưu vào nơi an toàn trước khi đóng. Nếu mất, bạn phải đặt lại mật khẩu mới.
        </Alert>
        <dl className="space-y-3">
          <CopyRow label="Tên database" value={credentials.databaseName} />
          <CopyRow label="Username" value={credentials.username} />
          <CopyRow label="Mật khẩu" value={credentials.password} secret />
        </dl>
        <p className="text-sm text-muted">
          Host <code>clouddb-b1tu.duckdns.org</code> · Port <code>5432</code> · SSL <code>verify-full</code>
          <br />
          Dùng tên database làm Maintenance database trong pgAdmin. Cần quản trị viên duyệt IP công cộng và cấu hình chứng chỉ CA tin cậy. Tối đa 5 kết nối đồng thời cho mỗi tài khoản PostgreSQL.
        </p>
        <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
          <input
            type="checkbox"
            checked={saved}
            onChange={(event) => setSaved(event.target.checked)}
            className="size-5 shrink-0 accent-primary"
          />
          Tôi đã lưu mật khẩu
        </label>
      </div>
    </Dialog>
  )
}
