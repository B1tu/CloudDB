import { Navigate, Outlet, useLocation } from 'react-router'
import type { Role } from '../types/api'
import { homePath, useAuth } from './context'
import { safeReturnPath } from './returnPath'

export function RequireAuth({ role }: { role?: Role }) {
  const { user, endReason } = useAuth()
  const location = useLocation()

  if (!user) {
    // Đăng xuất chủ động thì không nhớ trang cũ, tránh đưa tài khoản khác vào đó.
    const from = endReason === 'logout' ? undefined : location.pathname + location.search
    return <Navigate to="/login" replace state={from ? { from } : undefined} />
  }
  if (role && user.role !== role) return <Navigate to="/403" replace />
  return <Outlet />
}

/** Trang đăng nhập, đăng ký: người đã đăng nhập được chuyển vào ứng dụng. */
export function GuestOnly() {
  const { user } = useAuth()
  const location = useLocation()
  if (user) return <Navigate to={safeReturnPath(location.state) ?? homePath(user)} replace />
  return <Outlet />
}
