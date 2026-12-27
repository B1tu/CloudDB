import axios from 'axios'
import { API_BASE_URL } from './config'
import { ApiError, toApiError } from './errors'
import { HEALTH_AVAILABLE, isServerUp } from './health'

export const READ_TIMEOUT = 15_000
/** Tạo, đổi mật khẩu và xóa chạy DDL thật nên cần nhiều thời gian hơn. */
export const WRITE_TIMEOUT = 90_000

export const http = axios.create({ baseURL: API_BASE_URL, timeout: READ_TIMEOUT })

// Token chỉ nằm trong bộ nhớ của tab, không ghi vào storage.
let accessToken: string | null = null
let onUnauthorized: () => void = () => {}

export function setAccessToken(token: string | null) {
  accessToken = token
}

export function setUnauthorizedHandler(handler: () => void) {
  onUnauthorized = handler
}

http.interceptors.request.use((config) => {
  if (accessToken && !config.url?.startsWith('/auth/')) {
    config.headers.set('Authorization', `Bearer ${accessToken}`)
  }
  return config
})

http.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    const apiError: ApiError = toApiError(error)
    if (apiError.status !== 401 || !axios.isAxiosError(error)) throw apiError

    // Backend hiện biến lỗi nội bộ (ví dụ mất kết nối DB) thành 401 "Chưa xác thực.".
    // /auth/login sai mật khẩu có message khác, nên gặp message này ở đó là máy chủ lỗi.
    if (error.config?.url?.startsWith('/auth/')) {
      throw apiError.message === 'Chưa xác thực.' ? serverError() : apiError
    }

    // Chỉ kết thúc phiên khi token bị từ chối đúng là token đang dùng.
    const sent = error.config?.headers.get('Authorization')
    const isCurrent = () => accessToken !== null && sent === `Bearer ${accessToken}`
    if (isCurrent()) {
      if (HEALTH_AVAILABLE && !(await isServerUp())) throw serverError()
      if (isCurrent()) onUnauthorized()
    }
    throw apiError
  },
)

const serverError = () =>
  new ApiError('Máy chủ đang gặp sự cố. Vui lòng thử lại sau.', 'http', 503)
