import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import { holdSession } from '../auth/sessionHold'

/**
 * Giữ người dùng ở lại trang khi đang cấp phát hoặc đang hiện mật khẩu một lần:
 * rời trang lúc này sẽ mất mật khẩu.
 * Mỗi trang chỉ gọi một lần và giữ liên tục từ lúc gửi yêu cầu tới khi đóng hộp thoại, vì router
 * chỉ hỗ trợ một blocker và khoảng hở giữa hai blocker đủ để nút Back lọt qua.
 */
export function useLeaveGuard(active: boolean) {
  const blocker = useBlocker(active)

  useEffect(() => {
    if (blocker.state === 'blocked') blocker.reset()
  }, [blocker])

  useEffect(() => {
    if (!active) return
    const release = holdSession()
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => {
      release()
      window.removeEventListener('beforeunload', warn)
    }
  }, [active])
}
