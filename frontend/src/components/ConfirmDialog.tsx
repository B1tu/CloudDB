import { useState, type ReactNode } from 'react'
import { Button } from './ui/Button'
import { Dialog } from './ui/Dialog'
import { Field } from './ui/Field'

interface ConfirmDialogProps {
  title: string
  children: ReactNode
  confirmLabel: string
  danger?: boolean
  pending: boolean
  /** Bắt nhập lại đúng chuỗi này mới cho xác nhận. */
  typeToConfirm?: string
  onConfirm: () => void
  onClose: () => void
}

export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  danger,
  pending,
  typeToConfirm,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const [typed, setTyped] = useState('')
  const allowed = !typeToConfirm || typed === typeToConfirm

  return (
    <Dialog
      title={title}
      dismissible={!pending}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" disabled={pending} onClick={onClose}>
            Hủy
          </Button>
          <Button
            variant={danger ? 'danger' : 'primary'}
            loading={pending}
            disabled={!allowed}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-sm leading-relaxed">
        {children}
        {typeToConfirm && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (allowed && !pending) onConfirm()
            }}
          >
            <Field
              label="Nhập lại tên database để xác nhận"
              hint={
                <>
                  Tên cần nhập: <code className="font-mono font-semibold break-all">{typeToConfirm}</code>
                </>
              }
              value={typed}
              disabled={pending}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
            />
          </form>
        )}
      </div>
    </Dialog>
  )
}
