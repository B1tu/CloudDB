import { X } from 'lucide-react'
import { useId, useLayoutEffect, useRef, type ReactNode } from 'react'

interface DialogProps {
  title: string
  children: ReactNode
  footer?: ReactNode
  onClose?: () => void
  /** false: không đóng bằng Esc, nền hay nút X (đang xử lý hoặc đang hiện mật khẩu một lần). */
  dismissible?: boolean
  variant?: 'modal' | 'drawer'
}

/** Hộp thoại dùng <dialog> gốc: tự giữ focus bên trong và chặn nội dung phía sau. */
export function Dialog({
  title,
  children,
  footer,
  onClose,
  dismissible = true,
  variant = 'modal',
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const isDrawer = variant === 'drawer'

  useLayoutEffect(() => {
    const dialog = ref.current
    const opener = document.activeElement
    dialog?.showModal()
    return () => {
      dialog?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  function requestClose() {
    if (dismissible) onClose?.()
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault()
          requestClose()
        }
      }}
      onCancel={(event) => {
        // Nút Back của Android phát sự kiện cancel mà không có phím Esc.
        event.preventDefault()
        requestClose()
      }}
      onClose={(event) => {
        // Trình duyệt có thể ép đóng ở lần Esc thứ hai: mở lại nếu chưa được phép đóng.
        const dialog = event.currentTarget
        if (dialog.open || !dialog.isConnected) return
        if (dismissible) onClose?.()
        else dialog.showModal()
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
      className={
        isDrawer
          ? 'on-navy m-0 h-dvh max-h-none w-72 max-w-[85vw] bg-sidebar text-white'
          : 'm-auto max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-lg overflow-hidden rounded-xl bg-surface text-foreground shadow-xl'
      }
    >
      {isDrawer ? (
        <div className="flex h-full flex-col">
          <h2 id={titleId} className="sr-only">
            {title}
          </h2>
          {children}
        </div>
      ) : (
        <div className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
            <h2 id={titleId} className="py-1 text-lg font-bold">
              {title}
            </h2>
            {dismissible && onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng"
                className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            )}
          </div>
          <div className="min-h-0 overflow-y-auto px-5 py-4">{children}</div>
          {footer && (
            <div className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end">
              {footer}
            </div>
          )}
        </div>
      )}
    </dialog>
  )
}
