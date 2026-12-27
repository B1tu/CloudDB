import { http as mock, HttpResponse } from 'msw'
import { expect, it, vi } from 'vitest'
import { server } from '../test/server'
import { http, setAccessToken, setUnauthorizedHandler } from './client'
import { toApiError } from './errors'

const fail = async (url = '/probe', config = {}) =>
  toApiError(await http.get(url, config).catch((error: unknown) => error))

function respond(status: number, body: object | string) {
  server.use(
    mock.get('*/api/probe', () =>
      typeof body === 'string'
        ? new HttpResponse(body, { status })
        : HttpResponse.json(body, { status }),
    ),
  )
}

it.each([403, 404, 409, 503])('giữ message của backend với mã %i', async (status) => {
  respond(status, { message: 'Thông báo từ máy chủ.' })
  expect(await fail()).toMatchObject({ status, message: 'Thông báo từ máy chủ.', kind: 'http' })
})

it('đổi lỗi theo trường của mã 400 sang tiếng Việt', async () => {
  respond(400, {
    message: 'Dữ liệu không hợp lệ.',
    errors: { email: 'Email must be valid', other: 'Something new' },
  })
  expect((await fail()).fieldErrors).toEqual({
    email: 'Email không đúng định dạng.',
    other: 'Giá trị không hợp lệ.',
  })
})

it.each([500, 502])('không lộ nội dung lỗi %i', async (status) => {
  respond(status, { message: 'SQL error at secret_table' })
  expect((await fail()).message).toBe('Máy chủ gặp lỗi. Vui lòng thử lại sau.')
  respond(status, '<html>stack trace</html>')
  expect((await fail()).message).toBe('Máy chủ gặp lỗi. Vui lòng thử lại sau.')
})

it('phân biệt mất mạng và timeout, cả hai đều không rõ kết quả', async () => {
  server.use(mock.get('*/api/probe', () => HttpResponse.error()))
  expect(await fail()).toMatchObject({ kind: 'network', outcomeUnknown: true })
  server.use(mock.get('*/api/probe', () => new Promise<never>(() => {})))
  expect(await fail('/probe', { timeout: 30 })).toMatchObject({
    kind: 'timeout',
    outcomeUnknown: true,
  })
})

it('401 chỉ kết thúc phiên khi token bị từ chối là token hiện tại', async () => {
  const onUnauthorized = vi.fn()
  setUnauthorizedHandler(onUnauthorized)
  respond(401, { message: 'Chưa xác thực.' })

  await fail()
  expect(onUnauthorized).not.toHaveBeenCalled()

  setAccessToken('old')
  const pending = fail()
  await Promise.resolve()
  await pending
  expect(onUnauthorized).toHaveBeenCalledTimes(1)
  setUnauthorizedHandler(() => {})
})
