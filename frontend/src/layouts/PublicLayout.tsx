import { Link, Outlet } from 'react-router'
import { homePath, useAuth } from '../auth/context'
import { Logo } from '../components/Logo'

export function PublicLayout() {
  const { user } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="on-navy bg-sidebar text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="CloudDB, trang chủ" className="rounded-lg">
            <Logo inverted />
          </Link>
          <Link
            to={user ? homePath(user) : '/login'}
            className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold hover:bg-sidebar-hover"
          >
            {user ? 'Vào bảng điều khiển' : 'Đăng nhập'}
          </Link>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-border bg-surface">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-muted sm:px-6">
          CloudDB · Đồ án môn Cloud Computing
        </p>
      </footer>
    </div>
  )
}
