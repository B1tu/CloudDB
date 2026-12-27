export const IS_MOCK = import.meta.env.DEV && import.meta.env.MODE === 'mock'

// Chế độ mock luôn dùng địa chỉ cùng origin để không thể chạm tới API thật.
export const API_BASE_URL = (
  IS_MOCK ? '/api' : import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8080/api'
).replace(/\/+$/, '')
