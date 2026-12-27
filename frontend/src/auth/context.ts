import { createContext, useContext } from 'react'
import type { LoginRequest, User } from '../types/api'

export type EndReason = 'expired' | 'logout'

export interface AuthValue {
  user: User | null
  /** Lý do phiên gần nhất kết thúc, dùng cho thông báo ở trang đăng nhập. */
  endReason: EndReason | null
  login: (body: LoginRequest) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthValue | null>(null)

export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth phải nằm trong AuthProvider')
  return value
}

export const homePath = (user: User) => (user.role === 'ADMIN' ? '/admin' : '/databases')
