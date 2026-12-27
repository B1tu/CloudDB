export const DB_NAME_MAX = 63
export const DISPLAY_NAME_MAX = 100
export const PASSWORD_MAX_BYTES = 72

export function validateFullName(value: string) {
  if (!value.trim()) return 'Vui lòng nhập họ tên.'
  if (value.length > 100) return 'Họ tên tối đa 100 ký tự.'
}

export function validateEmail(value: string) {
  const email = value.trim()
  if (!email) return 'Vui lòng nhập email.'
  if (email.length > 255) return 'Email tối đa 255 ký tự.'
  if (!/^[^\s@.]+(\.[^\s@.]+)*@[^\s@.]+(\.[^\s@.]+)*$/.test(email)) return 'Email không đúng định dạng.'
}

/** Quy tắc khi đăng nhập: backend yêu cầu tối thiểu 8 ký tự. */
export function validateLoginPassword(value: string) {
  if (!value.trim()) return 'Vui lòng nhập mật khẩu.'
  if (value.length < 8) return 'Mật khẩu cần ít nhất 8 ký tự.'
}

/** BCrypt chỉ nhận 72 byte; chữ có dấu chiếm 2–3 byte nên phải đo theo UTF-8. */
export function validateNewPassword(value: string) {
  const basic = validateLoginPassword(value)
  if (basic) return basic
  if (new TextEncoder().encode(value).length > PASSWORD_MAX_BYTES) {
    return 'Mật khẩu quá dài: tối đa 72 byte, chữ có dấu tính 2–3 byte.'
  }
}

export function validateDatabaseName(value: string) {
  if (!value) return 'Vui lòng nhập tên database.'
  if (value.length > DB_NAME_MAX) return 'Tên database tối đa 63 ký tự.'
  if (!/^[a-z][a-z0-9_]*$/.test(value)) {
    return 'Bắt đầu bằng chữ thường, chỉ gồm chữ thường không dấu, số và dấu gạch dưới.'
  }
  if (value === 'postgres' || /^(pg_|clouddb_|template)/.test(value)) {
    return 'Tên này dành riêng cho hệ thống. Không dùng postgres hoặc tiền tố pg_, clouddb_, template.'
  }
}

export function validateDisplayName(value: string) {
  if (value.length > DISPLAY_NAME_MAX) return 'Tên hiển thị tối đa 100 ký tự.'
}

/** ID trên URL phải là số nguyên dương. */
export function parseId(value: string | undefined) {
  return value && /^[1-9]\d{0,14}$/.test(value) ? Number(value) : null
}
