import { HEALTH_AVAILABLE, isServerUp } from '../api/health'
import { useApi } from '../hooks/useApi'

/** Trạng thái máy chủ API, đặt trên nền navy. */
export function ApiHealth() {
  const health = useApi('health', isServerUp, { enabled: HEALTH_AVAILABLE })
  if (!HEALTH_AVAILABLE) return null

  const up = health.data
  const [dot, text] = health.pending
    ? ['bg-slate-400', 'Đang kiểm tra máy chủ…']
    : up
      ? ['bg-green-400', 'Máy chủ hoạt động']
      : ['bg-red-400', 'Không kết nối được máy chủ']

  return (
    <button
      type="button"
      onClick={health.reload}
      title="Kiểm tra lại"
      className="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 text-left text-xs text-slate-300 hover:bg-sidebar-hover"
    >
      <span className={`size-2 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <span role="status">{text}</span>
    </button>
  )
}
