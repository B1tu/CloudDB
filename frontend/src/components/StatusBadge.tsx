import { CircleHelp, Lock, UserCheck } from 'lucide-react'
import { DATABASE_STATUS } from '../lib/status'
import type { AccountStatus, DatabaseStatus } from '../types/api'

const BASE =
  'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ring-inset'

export function DatabaseStatusBadge({ status }: { status: DatabaseStatus }) {
  const info = DATABASE_STATUS[status] ?? {
    label: status,
    icon: CircleHelp,
    className: 'bg-slate-100 text-slate-700 ring-slate-300',
  }
  const Icon = info.icon
  return (
    <span className={`${BASE} ${info.className}`}>
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {info.label}
    </span>
  )
}

export function AccountStatusBadge({ status }: { status: AccountStatus }) {
  return status === 'ACTIVE' ? (
    <span className={`${BASE} bg-green-50 text-green-800 ring-green-200`}>
      <UserCheck className="size-3.5 shrink-0" aria-hidden="true" />
      Hoạt động
    </span>
  ) : (
    <span className={`${BASE} bg-red-50 text-red-800 ring-red-200`}>
      <Lock className="size-3.5 shrink-0" aria-hidden="true" />
      Đã khóa
    </span>
  )
}
