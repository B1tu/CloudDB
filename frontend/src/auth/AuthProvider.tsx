import { useEffect, useState, type ReactNode } from 'react'
import { getMe, login as loginRequest } from '../api/auth'
import { setAccessToken, setUnauthorizedHandler } from '../api/client'
import type { LoginRequest, User } from '../types/api'
import { AuthContext, type EndReason } from './context'
import { isSessionHeld, whenReleased } from './sessionHold'

const CHECK_INTERVAL = 30_000

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [endReason, setEndReason] = useState<EndReason | null>(null)
  const userId = user?.id

  function endSession(reason: EndReason) {
    setAccessToken(null)
    setUser(null)
    setEndReason(reason)
  }

  async function login(body: LoginRequest) {
    const { id, fullName, email, role, status, accessToken } = await loginRequest(body)
    setAccessToken(accessToken)
    setEndReason(null)
    setUser({ id, fullName, email, role, status })
  }

  useEffect(() => {
    setUnauthorizedHandler(() =>
      whenReleased(() => {
        setAccessToken(null)
        setUser(null)
        setEndReason('expired')
      }),
    )
    return () => setUnauthorizedHandler(() => {})
  }, [])

  // Quay lại tab: gọi /me để phát hiện phiên hết hạn hoặc tài khoản vừa bị khóa.
  useEffect(() => {
    if (userId === undefined) return
    let lastCheck = Date.now()
    const check = () => {
      if (document.visibilityState !== 'visible' || isSessionHeld()) return
      if (Date.now() - lastCheck < CHECK_INTERVAL) return
      lastCheck = Date.now()
      // 401 do interceptor xử lý; lỗi mạng không phải lý do để đăng xuất.
      getMe().catch(() => {})
    }
    document.addEventListener('visibilitychange', check)
    return () => document.removeEventListener('visibilitychange', check)
  }, [userId])

  return (
    <AuthContext value={{ user, endReason, login, logout: () => endSession('logout') }}>
      {children}
    </AuthContext>
  )
}
