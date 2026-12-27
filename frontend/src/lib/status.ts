import {
  CircleCheck,
  CircleX,
  Clock,
  KeyRound,
  Loader,
  Trash2,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react'
import type { DatabaseStatus } from '../types/api'

interface StatusInfo {
  label: string
  description: string
  icon: LucideIcon
  className: string
}

export const DATABASE_STATUS: Record<DatabaseStatus, StatusInfo> = {
  PENDING: {
    label: 'Đang chờ',
    description: 'Yêu cầu đã được ghi nhận và chưa được cấp phát.',
    icon: Clock,
    className: 'bg-sky-50 text-sky-800 ring-sky-200',
  },
  CREATING: {
    label: 'Đang tạo',
    description: 'Hệ thống đang tạo database và tài khoản PostgreSQL riêng.',
    icon: Loader,
    className: 'bg-sky-50 text-sky-800 ring-sky-200',
  },
  ACTIVE: {
    label: 'Hoạt động',
    description: 'Database sẵn sàng nhận kết nối.',
    icon: CircleCheck,
    className: 'bg-green-50 text-green-800 ring-green-200',
  },
  FAILED: {
    label: 'Cấp phát lỗi',
    description:
      'Database chưa được tạo thành công và không thể tự xóa. Hãy gửi ID này cho quản trị viên để đối chiếu. Bản ghi lỗi không tính vào hạn mức.',
    icon: CircleX,
    className: 'bg-red-50 text-red-800 ring-red-200',
  },
  ROTATING: {
    label: 'Đang đổi mật khẩu',
    description: 'Hệ thống đang đặt mật khẩu mới. Các thao tác khác tạm khóa.',
    icon: KeyRound,
    className: 'bg-amber-50 text-amber-900 ring-amber-200',
  },
  DELETING: {
    label: 'Đang xóa',
    description: 'Database đang được xóa.',
    icon: Trash2,
    className: 'bg-slate-100 text-slate-700 ring-slate-300',
  },
  DELETE_FAILED: {
    label: 'Xóa lỗi',
    description:
      'Lần xóa trước chưa thành công, thường do còn kết nối đang mở. Hãy ngắt mọi kết nối rồi thử xóa lại.',
    icon: TriangleAlert,
    className: 'bg-orange-50 text-orange-900 ring-orange-200',
  },
}

export const DATABASE_STATUSES = Object.keys(DATABASE_STATUS) as DatabaseStatus[]

const TRANSITIONAL: DatabaseStatus[] = ['PENDING', 'CREATING', 'ROTATING', 'DELETING']

export const isTransitional = (status: DatabaseStatus) => TRANSITIONAL.includes(status)
export const canReset = (status: DatabaseStatus) => status === 'ACTIVE'
export const canDelete = (status: DatabaseStatus) =>
  status === 'ACTIVE' || status === 'DELETE_FAILED'
