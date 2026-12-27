// Khi đang cấp phát hoặc đang hiện mật khẩu một lần, không được kết thúc phiên ngay:
// chuyển về trang đăng nhập lúc này sẽ làm mất mật khẩu. Việc kết thúc phiên được hoãn lại.
let holds = 0
let deferred: (() => void) | null = null

export function holdSession() {
  holds += 1
  return () => {
    holds -= 1
    if (holds > 0) return
    const run = deferred
    deferred = null
    run?.()
  }
}

export const isSessionHeld = () => holds > 0

/** Chạy ngay, hoặc chờ tới khi không còn gì cần giữ. */
export function whenReleased(callback: () => void) {
  if (holds > 0) deferred = callback
  else callback()
}
