import { lazy, Suspense } from 'react'
import { LoadingRows } from '../../components/ui/States'

// Trang duy nhất dùng thư viện biểu đồ nên tải riêng.
const StatisticsPage = lazy(async () => ({
  default: (await import('./StatisticsPage')).StatisticsPage,
}))

export function AdminHomePage() {
  return (
    <Suspense fallback={<LoadingRows />}>
      <StatisticsPage />
    </Suspense>
  )
}
