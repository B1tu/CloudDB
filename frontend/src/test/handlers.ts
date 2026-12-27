import { delay, http, HttpResponse } from 'msw'
import { DATABASE_STATUSES } from '../lib/status'
import type { Account, Database, Page } from '../types/api'
import { createAccounts, createDatabases, PASSWORD, type MockDatabase } from './fixtures'

const reply = (status: number, message: string) => HttpResponse.json({ message }, { status })

function paginate<T extends { id: number }>(items: T[], url: URL): Page<T> {
  const page = Number(url.searchParams.get('page') ?? 0)
  const size = Number(url.searchParams.get('size') ?? 20)
  const sorted = items.toSorted((a, b) => b.id - a.id)
  return {
    items: sorted.slice(page * size, (page + 1) * size),
    page,
    size,
    totalElements: items.length,
    totalPages: Math.ceil(items.length / size),
  }
}

const TIME = '2026-12-27T10:00:00'
const badRequest = () => reply(400, 'Tham số không hợp lệ.')

function invalid(errors: Record<string, string | false>) {
  const found = Object.fromEntries(Object.entries(errors).filter(([, message]) => message))
  return Object.keys(found).length > 0
    ? HttpResponse.json({ message: 'Dữ liệu không hợp lệ.', errors: found }, { status: 400 })
    : null
}

// Viết riêng theo DTO của backend, không dùng lại validation của giao diện để test phát hiện được sai lệch.
const emailError = (email: string) =>
  !email.trim()
    ? 'Email is required'
    : !/^[^\s@]+@[^\s@]+$/.test(email) || email.includes('..')
      ? 'Email must be valid'
      : false

function badPaging(url: URL) {
  const page = Number(url.searchParams.get('page') ?? 0)
  const size = Number(url.searchParams.get('size') ?? 20)
  return !Number.isInteger(page) || !Number.isInteger(size) || page < 0 || size < 1 || size > 100
}

const badChoice = (value: string | null, allowed: string[]) =>
  Boolean(value) && !allowed.includes(value!)

const HAS_ROLE = ['ACTIVE', 'ROTATING', 'DELETING', 'DELETE_FAILED']

function toResponse(db: MockDatabase): Database {
  const { id, databaseName, displayName, status, createdAt, updatedAt } = db
  return { id, databaseName, displayName, status, createdAt, updatedAt, username: HAS_ROLE.includes(db.status) ? `clouddb_tenant_${db.id}` : null }
}

/**
 * Mô phỏng backend trong bộ nhớ, theo đúng quy tắc của controller và service.
 * Hạn mức mặc định là 10 (backend: 3) vì tài khoản mẫu có sẵn database ở đủ 7 trạng thái.
 */
export function createHandlers({ latency = 0, limit = 10 } = {}) {
  const accounts = createAccounts()
  let databases = createDatabases()
  const passwords = new Map<string, string>()
  let nextId = 100

  const caller = (request: Request): Account | undefined => {
    const id = request.headers.get('Authorization')?.match(/^Bearer mock-token-(\d+)$/)?.[1]
    return accounts.find((item) => item.id === Number(id) && item.status === 'ACTIVE')
  }

  type Context = { request: Request; user: Account; id: number; url: URL }
  const secured =
    (admin: boolean, resolve: (context: Context) => Response | Promise<Response>) =>
    async ({ request, params }: { request: Request; params: Record<string, unknown> }) => {
      if (latency) await delay(latency)
      const user = caller(request)
      if (!user) return reply(401, 'Chưa xác thực.')
      if (admin && user.role !== 'ADMIN') return reply(403, 'Không có quyền truy cập.')
      if (params.id !== undefined && !/^-?\d+$/.test(String(params.id))) {
        return reply(400, 'Request không hợp lệ.')
      }
      return resolve({ request, user, id: Number(params.id), url: new URL(request.url) })
    }

  const owned = (user: Account, id: number) =>
    databases.find((db) => db.id === id && db.ownerId === user.id)
  const missing = () => reply(404, 'Không tìm thấy database.')
  const provisioned = (db: MockDatabase) => ({
    ...toResponse(db),
    password: `mock_${db.id}_${Math.random().toString(36).slice(2).padEnd(27, 'x')}`,
  })

  return [
    http.get('*/actuator/health', () => HttpResponse.json({ status: 'UP' })),

    http.post('*/api/auth/register', async ({ request }) => {
      if (latency) await delay(latency)
      const body = (await request.json()) as { fullName: string; email: string; password: string }
      const errors = invalid({
        fullName: !body.fullName.trim() && 'Full name is required',
        email: emailError(body.email),
        password:
          (body.password.length < 8 || body.password.length > 72) &&
          'Password must contain between 8 and 72 characters',
      })
      if (errors) return errors
      const email = body.email.trim().toLowerCase()
      if (accounts.some((item) => item.email === email)) return reply(409, 'Email đã được sử dụng.')
      const created: Account = {
        id: nextId++,
        fullName: body.fullName.trim(),
        email,
        role: 'USER',
        status: 'ACTIVE',
        createdAt: TIME,
        updatedAt: TIME,
      }
      accounts.push(created)
      passwords.set(email, body.password)
      const { id, fullName, role, status } = created
      return HttpResponse.json(
        { id, fullName, email, role, status, message: 'Đăng ký tài khoản thành công.' },
        { status: 201 },
      )
    }),

    http.post('*/api/auth/login', async ({ request }) => {
      if (latency) await delay(latency)
      const body = (await request.json()) as { email: string; password: string }
      const errors = invalid({
        email: emailError(body.email),
        password: body.password.length < 8 && 'Password must be at least 8 characters',
      })
      if (errors) return errors
      const user = accounts.find((item) => item.email === body.email.trim().toLowerCase())
      if (!user || body.password !== (passwords.get(user.email) ?? PASSWORD)) {
        return reply(401, 'Email hoặc mật khẩu không chính xác.')
      }
      if (user.status !== 'ACTIVE') return reply(403, 'Tài khoản không còn hoạt động.')
      const { id, fullName, email, role, status } = user
      return HttpResponse.json({
        id,
        fullName,
        email,
        role,
        status,
        message: 'Đăng nhập thành công.',
        accessToken: `mock-token-${id}`,
      })
    }),

    http.get('*/api/me', secured(false, ({ user }) => HttpResponse.json({ userId: user.id }))),

    http.get(
      '*/api/databases',
      secured(false, ({ user }) =>
        HttpResponse.json(databases.filter((db) => db.ownerId === user.id).map(toResponse)),
      ),
    ),
    http.post(
      '*/api/databases',
      secured(false, async ({ request, user }) => {
        const body = (await request.json()) as { databaseName: string; displayName?: string }
        const errors = invalid({
          databaseName:
            !/^[a-z][a-z0-9_]{0,62}$/.test(body.databaseName) &&
            'Database name must start with a lowercase letter and contain only lowercase letters, numbers, and underscores',
          displayName:
            (body.displayName?.length ?? 0) > 100 && 'Display name must not exceed 100 characters',
        })
        if (errors) return errors
        if (body.databaseName === 'postgres' || /^(pg_|clouddb_|template)/.test(body.databaseName)) {
          return reply(400, 'Tên database không hợp lệ hoặc dành riêng.')
        }
        if (databases.some((db) => db.databaseName === body.databaseName)) {
          return reply(409, 'Tên database đã tồn tại.')
        }
        const used = databases.filter((db) => db.ownerId === user.id && db.status !== 'FAILED')
        if (used.length >= limit) return reply(409, 'Đã đạt giới hạn database của tài khoản.')
        const created: MockDatabase = {
          id: nextId++,
          ownerId: user.id,
          databaseName: body.databaseName,
          displayName: body.displayName ?? null,
          status: 'ACTIVE',
          createdAt: TIME,
          updatedAt: TIME,
        }
        databases.push(created)
        return HttpResponse.json(provisioned(created), { status: 201 })
      }),
    ),
    http.get(
      '*/api/databases/:id',
      secured(false, ({ user, id }) => {
        const db = owned(user, id)
        return db ? HttpResponse.json(toResponse(db)) : missing()
      }),
    ),
    http.get(
      '*/api/databases/:id/size',
      secured(false, ({ user, id }) => {
        const db = user.role === 'ADMIN' ? databases.find((item) => item.id === id) : owned(user, id)
        if (!db) return reply(404, 'Không tìm thấy tài nguyên.')
        if (db.status !== 'ACTIVE') return reply(409, 'Database chưa hoạt động.')
        return HttpResponse.json({ id, sizeBytes: 7_906_787 })
      }),
    ),
    http.post(
      '*/api/databases/:id/credentials/reset',
      secured(false, ({ user, id }) => {
        const db = owned(user, id)
        if (!db) return missing()
        if (db.status !== 'ACTIVE') return reply(409, 'Database chưa sẵn sàng.')
        db.updatedAt = TIME
        return HttpResponse.json(provisioned(db))
      }),
    ),
    http.delete(
      '*/api/databases/:id',
      secured(false, ({ user, id }) => {
        const db = owned(user, id)
        if (!db) return missing()
        if (!['ACTIVE', 'DELETE_FAILED'].includes(db.status)) {
          return reply(409, 'Database chưa thể xóa tự động.')
        }
        databases = databases.filter((item) => item !== db)
        return new HttpResponse(null, { status: 204 })
      }),
    ),

    http.get(
      '*/api/admin/statistics',
      secured(true, () => {
        const users = (test: (item: Account) => boolean) => accounts.filter(test).length
        const dbs = (status: string) => databases.filter((db) => db.status === status).length
        return HttpResponse.json({
          totalUsers: accounts.length,
          activeUsers: users((item) => item.status === 'ACTIVE'),
          disabledUsers: users((item) => item.status === 'DISABLED'),
          admins: users((item) => item.role === 'ADMIN'),
          totalDatabases: databases.length,
          activeDatabases: dbs('ACTIVE'),
          failedDatabases: dbs('FAILED'),
          deleteFailedDatabases: dbs('DELETE_FAILED'),
          maxDatabasesPerUser: limit,
        })
      }),
    ),
    http.get(
      '*/api/admin/users',
      secured(true, ({ url }) => {
        const q = (url.searchParams.get('q') ?? '').trim().toLowerCase()
        const role = url.searchParams.get('role')
        const status = url.searchParams.get('status')
        if (
          badPaging(url) ||
          badChoice(role, ['ADMIN', 'USER']) ||
          badChoice(status, ['ACTIVE', 'DISABLED'])
        ) {
          return badRequest()
        }
        const found = accounts.filter(
          (item) =>
            (!q || item.email.includes(q) || item.fullName.toLowerCase().includes(q)) &&
            (!role || item.role === role) &&
            (!status || item.status === status),
        )
        return HttpResponse.json(paginate(found, url))
      }),
    ),
    http.get(
      '*/api/admin/users/:id',
      secured(true, ({ id }) => {
        const found = accounts.find((item) => item.id === id)
        return found ? HttpResponse.json(found) : reply(404, 'Không tìm thấy tài nguyên.')
      }),
    ),
    http.patch(
      '*/api/admin/users/:id/status',
      secured(true, async ({ request, user, id }) => {
        const { status } = (await request.json()) as { status: Account['status'] }
        if (badChoice(status || '?', ['ACTIVE', 'DISABLED'])) return badRequest()
        const target = accounts.find((item) => item.id === id)
        if (!target) return reply(404, 'Không tìm thấy tài nguyên.')
        if (target.id === user.id || target.role !== 'USER') {
          return reply(403, 'Chỉ được cập nhật tài khoản USER khác.')
        }
        target.status = status
        target.updatedAt = TIME
        return HttpResponse.json(target)
      }),
    ),
    http.get(
      '*/api/admin/databases',
      secured(true, ({ url }) => {
        const q = (url.searchParams.get('q') ?? '').trim().toLowerCase()
        const status = url.searchParams.get('status')
        const ownerId = url.searchParams.get('ownerId')
        if (
          badPaging(url) ||
          badChoice(status, DATABASE_STATUSES) ||
          (ownerId !== null && !(Number(ownerId) > 0))
        ) {
          return badRequest()
        }
        const found = databases.filter(
          (db) =>
            (!q || db.databaseName.includes(q) || db.displayName?.toLowerCase().includes(q)) &&
            (!status || db.status === status) &&
            (!ownerId || db.ownerId === Number(ownerId)),
        )
        return HttpResponse.json(paginate(found, url))
      }),
    ),
    http.get(
      '*/api/admin/databases/:id',
      secured(true, ({ id }) => {
        const found = databases.find((db) => db.id === id)
        return found ? HttpResponse.json(found) : reply(404, 'Không tìm thấy tài nguyên.')
      }),
    ),
  ]
}
