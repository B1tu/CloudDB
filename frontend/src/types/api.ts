// Khớp với DTO/record của backend. LocalDateTime không kèm múi giờ.
export type Role = 'USER' | 'ADMIN'
export type AccountStatus = 'ACTIVE' | 'DISABLED'
export type DatabaseStatus =
  | 'PENDING'
  | 'CREATING'
  | 'ACTIVE'
  | 'FAILED'
  | 'ROTATING'
  | 'DELETING'
  | 'DELETE_FAILED'

export interface RegisterRequest {
  fullName: string
  email: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface User {
  id: number
  fullName: string
  email: string
  role: Role
  status: AccountStatus
}

export interface RegisterResponse extends User {
  message: string
}

export interface LoginResponse extends User {
  message: string
  accessToken: string
}

export interface CreateDatabaseRequest {
  databaseName: string
  displayName?: string
}

export interface Database {
  id: number
  databaseName: string
  displayName: string | null
  status: DatabaseStatus
  createdAt: string | null
  updatedAt: string | null
  /** null khi database chưa có role PostgreSQL (PENDING, CREATING, FAILED). */
  username: string | null
}

/** Chỉ trả về khi tạo hoặc đặt lại mật khẩu. Không lưu, không log. */
export interface ProvisionedDatabase extends Database {
  username: string
  password: string
}

export interface DatabaseSize {
  id: number
  sizeBytes: number
}

export interface Account extends User {
  createdAt: string | null
  updatedAt: string | null
}

export interface AdminDatabase {
  id: number
  ownerId: number
  databaseName: string
  displayName: string | null
  status: DatabaseStatus
  createdAt: string | null
  updatedAt: string | null
}

export interface Page<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface Statistics {
  totalUsers: number
  activeUsers: number
  disabledUsers: number
  admins: number
  totalDatabases: number
  activeDatabases: number
  failedDatabases: number
  deleteFailedDatabases: number
  maxDatabasesPerUser: number
}
