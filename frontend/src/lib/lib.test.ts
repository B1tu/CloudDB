import { describe, expect, it } from 'vitest'
import { safeReturnPath } from '../auth/returnPath'
import { formatBytes, formatDateTime } from './format'
import { canDelete, canReset, DATABASE_STATUSES } from './status'
import { parseId, validateDatabaseName, validateEmail, validateNewPassword } from './validation'

describe('validateDatabaseName', () => {
  it.each(['a', 'shop_db', 'db1', 'a'.repeat(63), 'postgres_app', 'my_template'])(
    'chấp nhận %s',
    (name) => expect(validateDatabaseName(name)).toBeUndefined(),
  )
  it.each([
    '',
    '1db',
    '_db',
    'Shop',
    'shop-db',
    'cửa_hàng',
    'a b',
    'a'.repeat(64),
    'postgres',
    'pg_data',
    'clouddb_x',
    'template1',
    'templates',
  ])('từ chối "%s"', (name) => expect(validateDatabaseName(name)).toBeTruthy())
})

describe('validateNewPassword', () => {
  it('đo giới hạn 72 theo byte UTF-8', () => {
    expect(validateNewPassword('a'.repeat(72))).toBeUndefined()
    expect(validateNewPassword('a'.repeat(73))).toBeTruthy()
    // "ậ" chiếm 3 byte.
    expect(validateNewPassword('ậ'.repeat(24))).toBeUndefined()
    expect(validateNewPassword('ậ'.repeat(25))).toMatch(/72 byte/)
  })
  it('từ chối mật khẩu ngắn hoặc chỉ có khoảng trắng', () => {
    expect(validateNewPassword('1234567')).toBeTruthy()
    expect(validateNewPassword(' '.repeat(10))).toBeTruthy()
  })
})

it('validateEmail', () => {
  expect(validateEmail(' an@example.com ')).toBeUndefined()
  for (const value of ['an@', 'a@b..c', 'a..b@c.vn', '.a@b.vn', 'a@b.']) {
    expect(validateEmail(value)).toBeTruthy()
  }
  expect(validateEmail('a.b+c@d.edu.vn')).toBeUndefined()
  expect(validateEmail('')).toBeTruthy()
})

it('parseId chỉ nhận số nguyên dương', () => {
  expect(parseId('12')).toBe(12)
  for (const value of [undefined, '', '0', '-1', '1.5', 'abc', '1e3']) {
    expect(parseId(value)).toBeNull()
  }
})

it('formatDateTime giữ nguyên giờ máy chủ', () => {
  expect(formatDateTime('2026-12-27T23:05:09.123456')).toBe('27/12/2026 23:05')
  expect(formatDateTime(null)).toBe('—')
})

it('formatBytes chọn đơn vị phù hợp', () => {
  expect(formatBytes(512)).toBe('512 byte')
  expect(formatBytes(7_906_787)).toBe('7,5 MB')
  expect(formatBytes(3 * 1024 ** 3)).toBe('3 GB')
})

it('thao tác theo trạng thái đúng quy tắc backend', () => {
  expect(DATABASE_STATUSES.filter(canReset)).toEqual(['ACTIVE'])
  expect(DATABASE_STATUSES.filter(canDelete)).toEqual(['ACTIVE', 'DELETE_FAILED'])
})

it('safeReturnPath chỉ nhận đường dẫn nội bộ', () => {
  expect(safeReturnPath({ from: '/databases/1?a=b' })).toBe('/databases/1?a=b')
  for (const from of ['//evil.com', '/\\evil.com', 'https://evil.com', '', 5]) {
    expect(safeReturnPath({ from })).toBeNull()
  }
  expect(safeReturnPath(null)).toBeNull()
})
