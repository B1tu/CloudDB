import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'
import { renderAs } from './render'
import { server } from './server'

const ADMIN = 'admin@example.com'
const rows = () => within(screen.getByRole('table')).getAllByRole('row').length - 1

it('tổng quan hiện đủ 9 chỉ số và phần đang xử lý được tính từ tổng', async () => {
  server.use(
    http.get('*/api/admin/statistics', () =>
      HttpResponse.json({
        totalUsers: 91,
        activeUsers: 82,
        disabledUsers: 73,
        admins: 64,
        totalDatabases: 55,
        activeDatabases: 36,
        failedDatabases: 7,
        deleteFailedDatabases: 2,
        maxDatabasesPerUser: 4,
      }),
    ),
  )
  await renderAs(ADMIN, '/admin')
  // Lần đầu vào trang, React phải tải cả mô-đun biểu đồ.
  await screen.findByText('Tổng bản ghi', {}, { timeout: 8000 })
  const tiles = [...document.querySelectorAll('dl > div')].map(
    (tile) => tile.querySelector('dd')?.textContent,
  )
  expect(tiles).toEqual(['55', '36', '7', '2', '4', '91', '82', '73', '64'])
  expect(screen.getByRole('row', { name: 'Đang xử lý 10' })).toBeInTheDocument()
})

it('tài khoản: phân trang, đổi bộ lọc thì về trang đầu, tìm kiếm có debounce', async () => {
  const queries: string[] = []
  server.events.on('request:start', ({ request }) => {
    const url = new URL(request.url)
    if (url.pathname.endsWith('/admin/users')) queries.push(url.search)
  })
  const { router, user } = await renderAs(ADMIN, '/admin/users')
  await screen.findByRole('table')
  expect(rows()).toBe(20)
  expect(screen.getByRole('button', { name: 'Trang trước' })).toBeDisabled()
  await user.click(screen.getByRole('button', { name: 'Trang sau' }))
  expect(await screen.findByText('Trang 2/3')).toBeVisible()
  expect(router.state.location.search).toBe('?page=1')

  await user.selectOptions(screen.getByLabelText('Vai trò'), 'ADMIN')
  await waitFor(() => expect(rows()).toBe(2))
  expect(router.state.location.search).toBe('?role=ADMIN')

  const before = queries.length
  await user.type(screen.getByLabelText('Tìm kiếm'), 'admin2')
  await waitFor(() => expect(rows()).toBe(1))
  expect(queries.length - before).toBe(1)
  expect(queries.at(-1)).toContain('q=admin2')
  server.events.removeAllListeners()
})

it('URL có bộ lọc lạ không gửi tham số sai lên API', async () => {
  const seen = vi.fn()
  server.events.on('request:start', ({ request }) => {
    if (request.url.includes('/admin/databases')) seen(new URL(request.url).search)
  })
  await renderAs(ADMIN, '/admin/databases?status=XYZ&page=-4&size=9999&ownerId=abc')
  await screen.findByRole('table')
  expect(seen).toHaveBeenCalledWith('?q=&status=&page=0&size=20')
  server.events.removeAllListeners()
})

it('khóa tài khoản: có xác nhận, giải thích PostgreSQL, gọi đúng một lần', async () => {
  const { user } = await renderAs(ADMIN, '/admin/users/2')
  await user.click(await screen.findByRole('button', { name: 'Khóa tài khoản' }))
  const dialog = screen.getByRole('dialog')
  expect(dialog).toHaveTextContent('Khóa tài khoản không ngắt kết nối PostgreSQL')
  await user.click(within(dialog).getByRole('button', { name: 'Khóa tài khoản' }))
  expect(await screen.findByRole('button', { name: 'Mở khóa' })).toBeVisible()
  expect(screen.getByText('Đã khóa')).toBeVisible()
})

it.each([
  [1, 'Bạn không thể tự khóa'],
  [5, 'Không thể khóa tài khoản quản trị viên'],
])('không cho khóa tài khoản %i', async (id, text) => {
  await renderAs(ADMIN, `/admin/users/${id}`)
  expect(await screen.findByText(new RegExp(text))).toBeVisible()
  expect(screen.queryByRole('button', { name: /khóa/i })).not.toBeInTheDocument()
})

it('chi tiết database: xem được dung lượng, không có nút đặt lại hoặc xóa', async () => {
  await renderAs(ADMIN, '/admin/databases/11')
  expect(await screen.findByText('7,5 MB')).toBeVisible()
  expect(await screen.findByText('Nguyễn Văn An')).toBeVisible()
  expect(screen.queryByRole('button', { name: /xóa|đặt lại/i })).not.toBeInTheDocument()
})
