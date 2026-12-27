import { Link, useRouteError } from 'react-router'
import { homePath, useAuth } from '../../auth/context'
import { Button } from '../../components/ui/Button'
import { buttonClass } from '../../components/ui/buttonClass'

function MessagePage({ code, title, text }: { code: string; title: string; text: string }) {
  const { user } = useAuth()
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center gap-4 px-6 py-24 text-center">
      <title>{`${title} · CloudDB`}</title>
      <p className="font-mono text-lg font-semibold text-primary">{code}</p>
      <h1 className="text-2xl font-bold">{title}</h1>
      <p className="leading-relaxed text-muted">{text}</p>
      <Link to={user ? homePath(user) : '/'} className={buttonClass('primary')}>
        {user ? 'Về trang chính' : 'Về trang chủ'}
      </Link>
    </div>
  )
}

export function ForbiddenPage() {
  return (
    <MessagePage
      code="403"
      title="Bạn không có quyền xem trang này"
      text="Khu vực này chỉ dành cho quản trị viên."
    />
  )
}

export function NotFoundPage() {
  return (
    <MessagePage
      code="404"
      title="Không tìm thấy trang"
      text="Đường dẫn không đúng hoặc trang đã được chuyển đi."
    />
  )
}

/** Lỗi khi dựng giao diện hoặc tải mã trang. Không hiển thị chi tiết kỹ thuật cho người dùng. */
export function CrashPage() {
  const error = useRouteError()
  if (import.meta.env.DEV) console.error(error)
  return (
    <main className="mx-auto flex max-w-lg flex-col items-center gap-4 px-6 py-24 text-center">
      <title>Có lỗi xảy ra · CloudDB</title>
      <h1 className="text-2xl font-bold">Trang gặp lỗi</h1>
      <p className="leading-relaxed text-muted">
        Hãy tải lại trang. Bạn sẽ cần đăng nhập lại sau khi tải.
      </p>
      <Button onClick={() => location.reload()}>Tải lại trang</Button>
    </main>
  )
}
