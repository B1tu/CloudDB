import axios from 'axios'
import { API_BASE_URL } from './config'

// Khi phát triển, /actuator đi qua proxy của Vite. Ở bản deploy chỉ gọi được nếu cùng origin với API.
export const HEALTH_AVAILABLE =
  import.meta.env.DEV || new URL(API_BASE_URL, location.href).origin === location.origin

/** Không gửi token: bộ lọc JWT của backend đọc DB nên sẽ lỗi theo khi DB hỏng. */
export async function isServerUp(signal?: AbortSignal) {
  try {
    const { data } = await axios.get<{ status?: string }>('/actuator/health', {
      timeout: 5_000,
      signal,
    })
    return data?.status === 'UP'
  } catch {
    return false
  }
}
