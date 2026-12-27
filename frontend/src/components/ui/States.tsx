import { CircleX, Inbox, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'
import type { ApiError } from '../../api/errors'
import { Button } from './Button'

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-md bg-slate-200 ${className}`} aria-hidden="true" />
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" className="space-y-4 p-5">
      <span className="sr-only">Đang tải dữ liệu…</span>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-8" />
      ))}
    </div>
  )
}

interface MessageProps {
  title: string
  children?: ReactNode
  action?: ReactNode
}

export function EmptyState({ title, children, action }: MessageProps) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <Inbox className="size-10 text-slate-500" aria-hidden="true" />
      <p className="font-semibold">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
      {action}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: ApiError; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      <CircleX className="size-10 text-danger" aria-hidden="true" />
      <p className="font-semibold">Không tải được dữ liệu</p>
      <p className="max-w-md text-sm text-muted">{error.message}</p>
      <Button variant="secondary" onClick={onRetry}>
        <RefreshCw className="size-4" aria-hidden="true" />
        Thử lại
      </Button>
    </div>
  )
}
