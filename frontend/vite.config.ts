import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { msw } from 'msw/vite'
import { loadEnv } from 'vite'
import { defineConfig } from 'vitest/config'

const DEFAULT_API = 'http://127.0.0.1:8080/api'

export default defineConfig(({ mode, command }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiOrigin = new URL(env.VITE_API_BASE_URL || DEFAULT_API, DEFAULT_API).origin
  const mock = mode === 'mock' && command === 'serve'

  return {
    // Worker của MSW chỉ được phục vụ ở chế độ mock, không đi vào bản build.
    plugins: [react(), tailwindcss(), mock && msw({ mode: 'worker-only' })],
    server: {
      host: 'localhost',
      port: 5173,
      strictPort: true,
      // Backend chỉ bật CORS cho /api/**, nên health phải đi qua proxy khi phát triển.
      proxy: mock ? undefined : { '/actuator': { target: apiOrigin, changeOrigin: true } },
    },
    // Cùng cổng với dev vì CORS mặc định của backend chỉ cho phép localhost:5173.
    preview: { host: 'localhost', port: 5173, strictPort: true },
    test: {
      environment: 'jsdom',
      // Cùng origin với API mặc định, vì jsdom áp dụng CORS như trình duyệt.
      environmentOptions: { jsdom: { url: 'http://127.0.0.1:8080' } },
      setupFiles: './src/test/setup.ts',
      css: false,
      testTimeout: 15_000,
    },
  }
})
