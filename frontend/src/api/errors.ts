import { isAxiosError, isCancel } from 'axios'

export type ApiErrorKind = 'http' | 'network' | 'timeout' | 'canceled'

// Backend trả lỗi theo trường bằng tiếng Anh (Bean Validation), đổi sang tiếng Việt tại đây.
const FIELD_MESSAGES: Record<string, string> = {
  'Full name is required': 'Vui lòng nhập họ tên.',
  'Full name must not exceed 100 characters': 'Họ tên tối đa 100 ký tự.',
  'Email is required': 'Vui lòng nhập email.',
  'Email must be valid': 'Email không đúng định dạng.',
  'Email must not exceed 255 characters': 'Email tối đa 255 ký tự.',
  'Password is required': 'Vui lòng nhập mật khẩu.',
  'Password must be at least 8 characters': 'Mật khẩu cần ít nhất 8 ký tự.',
  'Password must contain between 8 and 72 characters': 'Mật khẩu cần từ 8 đến 72 ký tự.',
  'Database name is required': 'Vui lòng nhập tên database.',
  'Database name must not exceed 63 characters': 'Tên database tối đa 63 ký tự.',
  'Database name must start with a lowercase letter and contain only lowercase letters, numbers, and underscores':
    'Bắt đầu bằng chữ thường, chỉ gồm chữ thường không dấu, số và dấu gạch dưới.',
  'Display name must not exceed 100 characters': 'Tên hiển thị tối đa 100 ký tự.',
}

export class ApiError extends Error {
  kind: ApiErrorKind
  status?: number
  fieldErrors: Record<string, string>

  constructor(
    message: string,
    kind: ApiErrorKind,
    status?: number,
    fieldErrors: Record<string, string> = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.fieldErrors = fieldErrors
  }

  /** Không nhận được phản hồi: thao tác ghi có thể đã hoặc chưa được thực hiện. */
  get outcomeUnknown() {
    return this.kind === 'network' || this.kind === 'timeout'
  }
}

function fallbackMessage(status: number) {
  switch (status) {
    case 400:
      return 'Dữ liệu gửi lên không hợp lệ.'
    case 401:
      return 'Phiên đăng nhập không còn hiệu lực.'
    case 403:
      return 'Bạn không có quyền thực hiện thao tác này.'
    case 404:
      return 'Không tìm thấy dữ liệu.'
    case 409:
      return 'Thao tác xung đột với trạng thái hiện tại.'
    case 503:
      return 'Dịch vụ tạm thời chưa sẵn sàng. Vui lòng thử lại sau.'
    default:
      return 'Máy chủ gặp lỗi. Vui lòng thử lại sau.'
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (isCancel(error)) return new ApiError('Yêu cầu đã bị hủy.', 'canceled')
  if (!isAxiosError(error)) return new ApiError('Đã xảy ra lỗi không mong muốn.', 'http')

  if (!error.response) {
    return error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT'
      ? new ApiError('Máy chủ phản hồi quá lâu.', 'timeout')
      : new ApiError('Không kết nối được máy chủ. Kiểm tra mạng hoặc SSH tunnel.', 'network')
  }

  const { status } = error.response
  const data: unknown = error.response.data
  // Chỉ tin message của những mã backend chủ động trả về; lỗi 5xx khác có thể lộ chi tiết nội bộ.
  const trusted = status < 500 || status === 503
  const message =
    trusted && isRecord(data) && typeof data.message === 'string' && data.message
      ? data.message
      : fallbackMessage(status)

  const fieldErrors: Record<string, string> = {}
  if (status === 400 && isRecord(data) && isRecord(data.errors)) {
    for (const [field, text] of Object.entries(data.errors)) {
      fieldErrors[field] = FIELD_MESSAGES[String(text)] ?? 'Giá trị không hợp lệ.'
    }
  }
  return new ApiError(message, 'http', status, fieldErrors)
}
