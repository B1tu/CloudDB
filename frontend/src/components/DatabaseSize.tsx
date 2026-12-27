import { getDatabaseSize } from '../api/databases'
import { useApi } from '../hooks/useApi'
import { formatBytes, formatNumber } from '../lib/format'
import type { DatabaseStatus } from '../types/api'
import { Skeleton } from './ui/States'

/** Dung lượng tải riêng: lỗi ở đây không làm hỏng cả trang chi tiết. */
export function DatabaseSize({ id, status }: { id: number; status: DatabaseStatus }) {
  const active = status === 'ACTIVE'
  const size = useApi(`size:${id}`, (signal) => getDatabaseSize(id, signal), { enabled: active })

  if (!active) return <span className="text-muted">Chỉ đọc được khi database hoạt động</span>
  if (size.error && !size.pending) {
    return (
      <span>
        {size.error.message}{' '}
        <button
          type="button"
          onClick={size.reload}
          className="font-semibold text-primary underline underline-offset-2"
        >
          Thử lại
        </button>
      </span>
    )
  }
  if (!size.data) return <Skeleton className="h-5 w-24" />
  return (
    <span>
      {formatBytes(size.data.sizeBytes)}{' '}
      <span className="text-muted">({formatNumber(size.data.sizeBytes)} byte)</span>
    </span>
  )
}
