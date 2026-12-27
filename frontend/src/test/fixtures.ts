import type { Account, DatabaseStatus } from '../types/api'

/** Dữ liệu giả cho test và chế độ mock. Không phải tài khoản thật. */
export const PASSWORD = 'matkhau123'

export interface MockDatabase {
  id: number
  ownerId: number
  databaseName: string
  displayName: string | null
  status: DatabaseStatus
  createdAt: string
  updatedAt: string
}

const time = (day: number) => `2026-12-${String(day).padStart(2, '0')}T09:15:30.123456`

function account(id: number, fullName: string, email: string, extra: Partial<Account> = {}): Account {
  return {
    id,
    fullName,
    email,
    role: 'USER',
    status: 'ACTIVE',
    createdAt: time(1 + (id % 20)),
    updatedAt: time(1 + (id % 20)),
    ...extra,
  }
}

export function createAccounts(): Account[] {
  return [
    account(1, 'Quản Trị Viên', 'admin@example.com', { role: 'ADMIN' }),
    account(2, 'Nguyễn Văn An', 'an@example.com'),
    account(3, 'Trần Thị Bình', 'binh@example.com', { status: 'DISABLED' }),
    account(4, 'Lê Chưa Có Database', 'trong@example.com'),
    account(5, 'Quản Trị Phụ', 'admin2@example.com', { role: 'ADMIN' }),
    account(
      6,
      'Công Tằng Tôn Nữ Nguyễn Phước Hoàng Bảo Ngọc Minh Châu Thị Tên Rất Dài',
      'mot.dia.chi.email.rat.dai.de.kiem.tra.giao.dien@phong-thi-nghiem.example.com',
    ),
    ...Array.from({ length: 45 }, (_, index) =>
      account(index + 7, `Sinh Viên ${index + 1}`, `sinhvien${index + 1}@example.com`),
    ),
  ]
}

function database(
  id: number,
  databaseName: string,
  displayName: string | null,
  status: DatabaseStatus,
  ownerId = 2,
): MockDatabase {
  return {
    id,
    ownerId,
    databaseName,
    displayName,
    status,
    createdAt: time(10 + (id % 15)),
    updatedAt: time(10 + (id % 15)),
  }
}

export function createDatabases(): MockDatabase[] {
  return [
    database(11, 'shop_db', 'Cửa hàng trực tuyến', 'ACTIVE'),
    database(12, 'blog_db', null, 'DELETE_FAILED'),
    database(13, 'failed_db', 'Thử nghiệm lỗi', 'FAILED'),
    database(14, 'pending_db', null, 'PENDING'),
    database(15, 'creating_db', null, 'CREATING'),
    database(16, 'rotating_db', null, 'ROTATING'),
    database(17, 'deleting_db', null, 'DELETING'),
    database(
      18,
      'a_very_long_database_name_that_uses_all_sixty_three_characters_',
      'Tên hiển thị dài đúng một trăm ký tự dùng để kiểm tra việc xuống dòng trong bảng và trang chi tiết ạ',
      'ACTIVE',
    ),
    ...Array.from({ length: 30 }, (_, index) =>
      database(index + 20, `lab_${index + 1}`, null, 'ACTIVE', 7 + index),
    ),
  ]
}
