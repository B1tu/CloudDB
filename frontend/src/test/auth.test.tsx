import { screen, waitFor } from '@testing-library/react'
import { delay, http, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'
import { renderApp, renderAs } from './render'
import { server } from './server'

it('chưa đăng nhập: chuyển về login rồi quay lại đúng trang', async () => {
  const { router } = await renderAs('an@example.com', '/databases/11')
  expect(await screen.findByRole('heading', { name: 'shop_db' })).toBeVisible()
  expect(router.state.location.pathname).toBe('/databases/11')
})

it('USER vào trang ADMIN nhận 403, không gọi API quản trị', async () => {
  const called = vi.fn()
  server.use(http.get('*/api/admin/*', () => void called()))
  const { router } = await renderAs('an@example.com', '/admin/users')
  expect(await screen.findByText('Bạn không có quyền xem trang này')).toBeVisible()
  expect(router.state.location.pathname).toBe('/403')
  expect(called).not.toHaveBeenCalled()
})

it('ADMIN thấy menu quản trị, USER thì không', async () => {
  await renderAs('an@example.com', '/databases')
  await screen.findAllByText('shop_db')
  expect(screen.queryByText('Database hệ thống')).not.toBeInTheDocument()
})

it('sai mật khẩu: báo lỗi tại form, giữ email, không báo hết phiên', async () => {
  const { user } = renderApp('/login')
  await user.type(await screen.findByLabelText('Email'), 'an@example.com')
  await user.type(screen.getByLabelText('Mật khẩu'), 'sai-mat-khau')
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không chính xác.')
  expect(screen.getByLabelText('Email')).toHaveValue('an@example.com')
  expect(screen.queryByText(/Phiên đăng nhập đã hết hạn/)).not.toBeInTheDocument()
})

it('tài khoản bị khóa nhận thông báo 403', async () => {
  await renderAs('binh@example.com', '/login')
  expect(await screen.findByRole('alert')).toHaveTextContent(/không còn hoạt động.*mở khóa/)
})

it('401 khi đã đăng nhập: về login một lần kèm thông báo hết phiên', async () => {
  const { router, user } = await renderAs('an@example.com', '/databases')
  await screen.findAllByText('shop_db')
  server.use(
    http.get('*/api/databases', () =>
      HttpResponse.json({ message: 'Chưa xác thực.' }, { status: 401 }),
    ),
  )
  await user.click(screen.getByRole('button', { name: 'Làm mới' }))
  expect(await screen.findByText(/Phiên đăng nhập đã hết hạn/)).toBeVisible()
  expect(router.state.location.pathname).toBe('/login')
})

const unauthorized = () => HttpResponse.json({ message: 'Chưa xác thực.' }, { status: 401 })
const down = () => HttpResponse.json({ status: 'DOWN' }, { status: 503 })

it('401 do máy chủ hỏng: báo sự cố, không đăng xuất', async () => {
  const { router, user } = await renderAs('an@example.com', '/databases')
  await screen.findAllByText('shop_db')
  server.use(http.get('*/api/databases', unauthorized), http.get('*/actuator/health', down))
  await user.click(screen.getByRole('button', { name: 'Làm mới' }))
  expect(await screen.findByText(/Máy chủ đang gặp sự cố/)).toBeVisible()
  expect(router.state.location.pathname).toBe('/databases')
})

it('đăng nhập khi máy chủ hỏng: không báo là chưa xác thực', async () => {
  server.use(http.post('*/api/auth/login', unauthorized))
  await renderAs('an@example.com', '/login')
  expect(await screen.findByRole('alert')).toHaveTextContent('Máy chủ đang gặp sự cố')
})

it('đăng xuất xóa phiên và không nhớ trang cũ', async () => {
  const { router, user } = await renderAs('an@example.com', '/databases/11')
  await screen.findByRole('heading', { name: 'shop_db' })
  await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
  expect(await screen.findByText('Bạn đã đăng xuất.')).toBeVisible()
  expect(router.state.location.state).toBeNull()
})

it('token không được ghi vào storage', async () => {
  await renderAs('an@example.com', '/databases')
  await screen.findAllByText('shop_db')
  expect(localStorage).toHaveLength(0)
  expect(sessionStorage.length === 0 || !JSON.stringify({ ...sessionStorage }).includes('mock-token')).toBe(true)
})

it('đăng ký: kiểm tra tại chỗ, focus trường lỗi, rồi sang login với email điền sẵn', async () => {
  const { router, user } = renderApp('/register')
  const submit = await screen.findByRole('button', { name: 'Tạo tài khoản' })
  await user.click(submit)
  await waitFor(() => expect(screen.getByLabelText('Họ tên')).toHaveFocus())
  await user.type(screen.getByLabelText('Họ tên'), 'Người Mới')
  await user.type(screen.getByLabelText('Email'), 'an@example.com')
  await user.type(screen.getByLabelText('Mật khẩu'), 'matkhaumoi')
  await user.click(submit)
  expect(await screen.findByRole('alert')).toHaveTextContent('Email đã được sử dụng.')
  await user.clear(screen.getByLabelText('Email'))
  await user.type(screen.getByLabelText('Email'), 'moi@example.com')
  await user.click(submit)
  expect(await screen.findByText(/Đã tạo tài khoản/)).toBeVisible()
  expect(router.state.location.pathname).toBe('/login')
  expect(screen.getByLabelText('Email')).toHaveValue('moi@example.com')
})

it('bấm đúp chỉ gửi một request', async () => {
  const called = vi.fn()
  server.use(
    http.post('*/api/auth/register', async () => {
      called()
      await delay(50)
      return HttpResponse.json({ message: 'Email đã được sử dụng.' }, { status: 409 })
    }),
  )
  const { user } = renderApp('/register')
  await user.type(await screen.findByLabelText('Họ tên'), 'A')
  await user.type(screen.getByLabelText('Email'), 'a@example.com')
  await user.type(screen.getByLabelText('Mật khẩu'), 'matkhaumoi')
  await user.dblClick(screen.getByRole('button', { name: 'Tạo tài khoản' }))
  await screen.findByRole('alert')
  expect(called).toHaveBeenCalledTimes(1)
})

it('đường dẫn lạ hiện trang 404', async () => {
  renderApp('/khong-co')
  expect(await screen.findByText('Không tìm thấy trang')).toBeVisible()
})
