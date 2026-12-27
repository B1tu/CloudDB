import { Database, LayoutDashboard, LogOut, Menu, Server, Users, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { homePath, useAuth } from '../auth/context'
import { ApiHealth } from '../components/ApiHealth'
import { Logo } from '../components/Logo'
import { Dialog } from '../components/ui/Dialog'
import type { User } from '../types/api'

const ADMIN_LINKS = [
  { to: '/admin', label: 'Tổng quan', icon: LayoutDashboard, end: true },
  { to: '/admin/users', label: 'Tài khoản', icon: Users },
  { to: '/admin/databases', label: 'Database hệ thống', icon: Server },
]

function linkClass({ isActive }: { isActive: boolean }) {
  return `flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-sidebar-hover text-accent'
      : 'text-slate-200 hover:bg-sidebar-hover hover:text-white'
  }`
}

function SidebarContent({
  user,
  onNavigate,
  onLogout,
}: {
  user: User
  onNavigate?: () => void
  onLogout: () => void
}) {
  return (
    <>
      <nav aria-label="Điều hướng chính" className="flex-1 overflow-y-auto px-3 py-4">
        <ul className="space-y-1">
          <li>
            <NavLink to="/databases" className={linkClass} onClick={onNavigate}>
              <Database className="size-5 shrink-0" aria-hidden="true" />
              Database của tôi
            </NavLink>
          </li>
        </ul>
        {user.role === 'ADMIN' && (
          <>
            <p className="mt-6 mb-2 px-3 text-xs font-semibold text-slate-300">Quản trị</p>
            <ul className="space-y-1">
              {ADMIN_LINKS.map(({ to, label, icon: Icon, end }) => (
                <li key={to}>
                  <NavLink to={to} end={end} className={linkClass} onClick={onNavigate}>
                    <Icon className="size-5 shrink-0" aria-hidden="true" />
                    {label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </>
        )}
      </nav>
      <div className="border-t border-white/15 px-3 py-3">
        <ApiHealth />
        <div className="px-3 py-2">
          <p className="truncate text-sm font-semibold" title={user.fullName}>
            {user.fullName}
          </p>
          <p className="truncate text-xs text-slate-300" title={user.email}>
            {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onLogout}
          className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-slate-200 hover:bg-sidebar-hover hover:text-white"
        >
          <LogOut className="size-5" aria-hidden="true" />
          Đăng xuất
        </button>
      </div>
    </>
  )
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const lastPath = useRef(pathname)

  // Chuyển trang: đưa focus về nội dung để người dùng bàn phím không bị kẹt ở menu.
  useEffect(() => {
    if (lastPath.current === pathname) return
    lastPath.current = pathname
    mainRef.current?.focus({ preventScroll: true })
  }, [pathname])

  // Mở rộng cửa sổ khi menu mobile đang mở thì đóng menu lại.
  useEffect(() => {
    if (!menuOpen) return
    const wide = window.matchMedia('(min-width: 64rem)')
    const close = () => wide.matches && setMenuOpen(false)
    wide.addEventListener('change', close)
    return () => wide.removeEventListener('change', close)
  }, [menuOpen])

  if (!user) return null

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a
        href="#noi-dung"
        className="fixed top-2 left-2 z-20 rounded-lg bg-surface px-4 py-3 font-semibold text-primary not-focus:sr-only"
      >
        Bỏ qua menu
      </a>

      <aside className="on-navy sticky top-0 hidden h-dvh flex-col bg-sidebar text-white lg:flex">
        <Link to={homePath(user)} aria-label="CloudDB, trang chính" className="m-3 mb-0 rounded-lg p-3">
          <Logo inverted />
        </Link>
        <SidebarContent user={user} onLogout={logout} />
      </aside>

      <header className="on-navy sticky top-0 z-10 flex items-center gap-2 bg-sidebar px-2 py-2 text-white lg:hidden">
        <button
          type="button"
          onClick={() => setMenuOpen(true)}
          aria-label="Mở menu"
          aria-haspopup="dialog"
          className="flex size-11 items-center justify-center rounded-lg hover:bg-sidebar-hover"
        >
          <Menu className="size-6" />
        </button>
        <Link to={homePath(user)} aria-label="CloudDB, trang chính" className="rounded-lg">
          <Logo inverted />
        </Link>
      </header>

      {menuOpen && (
        <Dialog title="Menu" variant="drawer" onClose={() => setMenuOpen(false)}>
          <div className="flex items-center justify-between p-3 pb-0">
            <Logo inverted />
            <button
              type="button"
              onClick={() => setMenuOpen(false)}
              aria-label="Đóng menu"
              className="flex size-11 items-center justify-center rounded-lg hover:bg-sidebar-hover"
            >
              <X className="size-6" />
            </button>
          </div>
          <SidebarContent user={user} onNavigate={() => setMenuOpen(false)} onLogout={logout} />
        </Dialog>
      )}

      <main ref={mainRef} id="noi-dung" tabIndex={-1} className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto max-w-6xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
