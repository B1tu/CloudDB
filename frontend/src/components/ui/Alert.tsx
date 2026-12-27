import { CircleCheck, CircleX, Info, TriangleAlert } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

const TONES = {
  info: { icon: Info, className: 'border-sky-200 bg-sky-50 text-sky-950' },
  success: { icon: CircleCheck, className: 'border-green-200 bg-green-50 text-green-950' },
  warning: { icon: TriangleAlert, className: 'border-amber-300 bg-amber-50 text-amber-950' },
  error: { icon: CircleX, className: 'border-red-200 bg-red-50 text-red-950' },
}

interface AlertProps {
  tone?: keyof typeof TONES
  title?: string
  children?: ReactNode
  /** true: đọc ngay bằng trình đọc màn hình (kết quả của thao tác vừa thực hiện). */
  live?: boolean
  /** Đưa focus và cuộn tới thông báo, dùng khi thao tác được bấm ở cuối trang. */
  focusOnMount?: boolean
}

export function Alert({
  tone = 'info',
  title,
  children,
  live = false,
  focusOnMount = false,
}: AlertProps) {
  const ref = useRef<HTMLDivElement>(null)
  const { icon: Icon, className } = TONES[tone]
  useEffect(() => {
    if (focusOnMount) ref.current?.focus()
  }, [focusOnMount])

  return (
    <div
      ref={ref}
      tabIndex={focusOnMount ? -1 : undefined}
      role={live ? 'alert' : undefined}
      className={`flex gap-3 rounded-lg border px-4 py-3 text-sm leading-relaxed ${className}`}
    >
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 wrap-anywhere">
        {title && <p className="font-semibold">{title}</p>}
        {children}
      </div>
    </div>
  )
}
