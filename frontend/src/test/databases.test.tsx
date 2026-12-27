import { screen, waitFor, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'
import type { DatabaseStatus } from '../types/api'
import { renderAs } from './render'
import { server } from './server'

const USER = 'an@example.com'
const SECRET = 'Bi_Mat_Chi_Hien_Mot_Lan'
const created = {
  id: 50,
  databaseName: 'moi_db',
  displayName: null,
  status: 'ACTIVE',
  createdAt: null,
  updatedAt: null,
  username: 'clouddb_tenant_50',
}

function trackCreate() {
  const called = vi.fn()
  server.use(
    http.post('*/api/databases', async ({ request }) => {
      called(await request.json())
      return HttpResponse.json({ ...created, password: SECRET }, { status: 201 })
    }),
    http.get('*/api/databases/50', () => HttpResponse.json(created)),
  )
  return called
}

it('danh sách: tìm kiếm và lọc theo trạng thái', async () => {
  const { user } = await renderAs(USER, '/databases')
  const table = await screen.findByRole('table')
  expect(within(table).getAllByRole('row')).toHaveLength(9)
  await user.type(screen.getByLabelText('Tìm kiếm'), 'CỬA HÀNG')
  expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2)
  await user.selectOptions(screen.getByLabelText('Trạng thái'), 'FAILED')
  expect(screen.getByText('Không có database phù hợp')).toBeVisible()
})

it('danh sách rỗng và lỗi có thử lại', async () => {
  const { user } = await renderAs('trong@example.com', '/databases')
  expect(await screen.findByText('Bạn chưa có database nào')).toBeVisible()
  server.use(http.get('*/api/databases', () => HttpResponse.error(), { once: true }))
  await user.click(screen.getByRole('button', { name: 'Làm mới' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Không kết nối được máy chủ')
  await user.click(screen.getByRole('button', { name: 'Làm mới' }))
  await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
})

it('tạo: chặn tên dành riêng, không gọi API', async () => {
  const called = trackCreate()
  const { user } = await renderAs(USER, '/databases/new')
  await user.type(await screen.findByLabelText('Tên database'), 'pg_test')
  await user.click(screen.getByRole('button', { name: 'Tạo database' }))
  expect(screen.getByText(/Tên này dành riêng/)).toBeVisible()
  expect(called).not.toHaveBeenCalled()
})

it('tạo: mật khẩu hiện một lần, phải xác nhận mới đóng, không lọt ra ngoài', async () => {
  const log = vi.spyOn(console, 'log')
  const called = trackCreate()
  const { router, user } = await renderAs(USER, '/databases/new')
  await user.type(await screen.findByLabelText('Tên database'), 'moi_db')
  await user.click(screen.getByRole('button', { name: 'Tạo database' }))

  const dialog = await screen.findByRole('dialog', { name: 'Đã tạo database' })
  expect(called.mock.calls).toEqual([[{ databaseName: 'moi_db' }]])
  expect(document.body).not.toHaveTextContent(SECRET)
  await user.click(within(dialog).getByRole('button', { name: 'Hiện mật khẩu' }))
  expect(within(dialog).getByText(SECRET)).toBeVisible()
  await user.click(within(dialog).getByRole('button', { name: 'Sao chép mật khẩu' }))
  expect(await navigator.clipboard.readText()).toBe(SECRET)

  const close = within(dialog).getByRole('button', { name: 'Đóng' })
  expect(close).toBeDisabled()
  await user.keyboard('{Escape}')
  await router.navigate('/databases')
  expect(screen.getByRole('dialog', { name: 'Đã tạo database' })).toBeInTheDocument()

  await user.click(within(dialog).getByLabelText('Tôi đã lưu mật khẩu'))
  await user.click(close)
  expect(await screen.findByRole('heading', { name: 'moi_db' })).toBeVisible()
  expect(router.state.location.pathname).toBe('/databases/50')
  expect(document.documentElement.outerHTML).not.toContain(SECRET)
  expect(JSON.stringify([{ ...localStorage }, { ...sessionStorage }])).not.toContain(SECRET)
  expect(JSON.stringify(router.state.location)).not.toContain(SECRET)
  expect(JSON.stringify(log.mock.calls)).not.toContain(SECRET)
})

it('tạo: lỗi 409 giữ dữ liệu đã nhập', async () => {
  const { user } = await renderAs(USER, '/databases/new')
  await user.type(await screen.findByLabelText('Tên database'), 'lab_1')
  await user.click(screen.getByRole('button', { name: 'Tạo database' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Tên database đã tồn tại.')
  expect(screen.getByLabelText('Tên database')).toHaveValue('lab_1')
})

it('tạo: mất phản hồi thì đối chiếu danh sách, không tự gửi lại', async () => {
  const called = vi.fn()
  server.use(
    http.post('*/api/databases', () => {
      called()
      return HttpResponse.error()
    }),
  )
  const { user } = await renderAs(USER, '/databases/new')
  await user.type(await screen.findByLabelText('Tên database'), 'moi_db')
  await user.click(screen.getByRole('button', { name: 'Tạo database' }))
  expect(await screen.findByText(/Chưa thấy moi_db/)).toBeVisible()

  server.use(http.get('*/api/databases', () => HttpResponse.json([created])))
  await user.click(screen.getByRole('button', { name: 'Kiểm tra lại' }))
  expect(await screen.findByRole('link', { name: 'Xem chi tiết' })).toHaveAttribute(
    'href',
    '/databases/50',
  )
  expect(called).toHaveBeenCalledTimes(1)
})

it.each<[number, DatabaseStatus, boolean, string | null]>([
  [11, 'ACTIVE', true, 'Xóa database'],
  [12, 'DELETE_FAILED', false, 'Thử xóa lại'],
  [13, 'FAILED', false, null],
  [14, 'PENDING', false, null],
  [15, 'CREATING', false, null],
  [16, 'ROTATING', false, null],
  [17, 'DELETING', false, null],
])('chi tiết %i (%s): chỉ hiện thao tác được phép', async (id, status, reset, remove) => {
  const size = vi.fn()
  server.use(
    http.get('*/api/databases/:id/size', () => {
      size()
      return HttpResponse.json({ message: 'Không đọc được dung lượng.' }, { status: 503 })
    }),
  )
  await renderAs(USER, `/databases/${id}`)
  await screen.findByText('Username PostgreSQL')
  expect(Boolean(screen.queryByRole('button', { name: 'Đặt lại mật khẩu' }))).toBe(reset)
  const removeButton = screen.queryByRole('button', { name: /xóa/i })
  if (remove) expect(removeButton).toHaveAccessibleName(remove)
  else expect(removeButton).toBeNull()
  if (status === 'ACTIVE') {
    expect(await screen.findByText('Không đọc được dung lượng.')).toBeVisible()
  }
  expect(size).toHaveBeenCalledTimes(status === 'ACTIVE' ? 1 : 0)
})

it('đặt lại mật khẩu: xác nhận rồi hiện mật khẩu mới', async () => {
  const { user } = await renderAs(USER, '/databases/11')
  await user.click(await screen.findByRole('button', { name: 'Đặt lại mật khẩu' }))
  const confirm = screen.getByRole('dialog', { name: 'Đặt lại mật khẩu?' })
  await user.click(within(confirm).getByRole('button', { name: 'Đặt lại mật khẩu' }))
  const dialog = await screen.findByRole('dialog', { name: 'Mật khẩu mới' })
  await user.click(within(dialog).getByLabelText('Tôi đã lưu mật khẩu'))
  await user.click(within(dialog).getByRole('button', { name: 'Đóng' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
})

it('hết phiên khi đang hiện mật khẩu: chờ đóng hộp thoại mới về login', async () => {
  const { router, user } = await renderAs(USER, '/databases/11')
  await user.click(await screen.findByRole('button', { name: 'Đặt lại mật khẩu' }))
  server.use(
    http.get('*/api/databases/11', () =>
      HttpResponse.json({ message: 'Chưa xác thực.' }, { status: 401 }),
    ),
  )
  await user.click(
    within(screen.getByRole('dialog')).getByRole('button', { name: 'Đặt lại mật khẩu' }),
  )
  await screen.findByText('Chưa cập nhật được thông tin')
  const dialog = screen.getByRole('dialog', { name: 'Mật khẩu mới' })
  expect(router.state.location.pathname).toBe('/databases/11')
  await user.click(within(dialog).getByLabelText('Tôi đã lưu mật khẩu'))
  await user.click(within(dialog).getByRole('button', { name: 'Đóng' }))
  expect(await screen.findByText(/Phiên đăng nhập đã hết hạn/)).toBeVisible()
})

it('tạo: chốt chặn rời trang giữ liên tục từ lúc gửi tới khi đóng hộp thoại', async () => {
  const warn = vi.spyOn(console, 'warn')
  trackCreate()
  const { router, user } = await renderAs(USER, '/databases/new')
  await user.type(await screen.findByLabelText('Tên database'), 'moi_db')
  // Thử rời trang ở mọi lần giao diện thay đổi, kể cả ngay khi có kết quả.
  const observer = new MutationObserver(() => void router.navigate('/databases'))
  await user.click(screen.getByRole('button', { name: 'Tạo database' }))
  observer.observe(document.body, { childList: true, subtree: true })
  await screen.findByRole('dialog', { name: 'Đã tạo database' })
  observer.disconnect()
  expect(router.state.location.pathname).toBe('/databases/new')
  expect(JSON.stringify(warn.mock.calls)).not.toContain('blocker')
})

it('xóa: phải nhập đúng tên, thành công thì về danh sách', async () => {
  const { router, user } = await renderAs(USER, '/databases/11')
  await user.click(await screen.findByRole('button', { name: 'Xóa database' }))
  const dialog = screen.getByRole('dialog')
  const confirm = within(dialog).getByRole('button', { name: 'Xóa vĩnh viễn' })
  await user.type(within(dialog).getByRole('textbox'), 'shop_d')
  expect(confirm).toBeDisabled()
  await user.type(within(dialog).getByRole('textbox'), 'b')
  await user.click(confirm)
  await waitFor(() => expect(router.state.location.pathname).toBe('/databases'))
  await screen.findAllByText('blog_db')
  expect(screen.queryByText('shop_db')).not.toBeInTheDocument()
})

it('xóa thất bại: hiện message của máy chủ', async () => {
  const message = 'Chưa thể xóa database. Ngắt kết nối khách hàng rồi thử lại.'
  server.use(http.delete('*/api/databases/11', () => HttpResponse.json({ message }, { status: 409 })))
  const { user } = await renderAs(USER, '/databases/11')
  await user.click(await screen.findByRole('button', { name: 'Xóa database' }))
  await user.type(within(screen.getByRole('dialog')).getByRole('textbox'), 'shop_db')
  await user.click(screen.getByRole('button', { name: 'Xóa vĩnh viễn' }))
  expect(await screen.findByText(message)).toBeVisible()
  await waitFor(() => expect(screen.getByRole('alert')).toHaveFocus())
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('database của người khác báo không tìm thấy', async () => {
  await renderAs(USER, '/databases/20')
  expect(await screen.findByText('Không tìm thấy database')).toBeVisible()
})
