import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, vi } from 'vitest'
import { setAccessToken } from '../api/client'
import { createHandlers } from './handlers'
import { server } from './server'

// jsdom chưa có các API trình duyệt này.
window.scrollTo = vi.fn() as typeof window.scrollTo
window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true
}
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.open = false
}

beforeAll(() => server.listen({ onUnhandledFrame: 'error' }))
// Mỗi test có dữ liệu mock riêng.
beforeEach(() => server.resetHandlers(...createHandlers()))
afterEach(() => {
  cleanup()
  setAccessToken(null)
  localStorage.clear()
  sessionStorage.clear()
})
afterAll(() => server.close())
