import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { createDatabase, listDatabases } from '../../api/databases'
import { toApiError } from '../../api/errors'
import { CredentialsDialog } from '../../components/CredentialsDialog'
import { DatabaseStatusBadge } from '../../components/StatusBadge'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { buttonClass } from '../../components/ui/buttonClass'
import { Card } from '../../components/ui/Card'
import { Dialog } from '../../components/ui/Dialog'
import { Field } from '../../components/ui/Field'
import { PageHeader } from '../../components/ui/PageHeader'
import { useAction } from '../../hooks/useAction'
import { useLeaveGuard } from '../../hooks/useLeaveGuard'
import { collectErrors, focusFirstInvalid } from '../../lib/form'
import {
  DB_NAME_MAX,
  DISPLAY_NAME_MAX,
  validateDatabaseName,
  validateDisplayName,
} from '../../lib/validation'
import type { Database, ProvisionedDatabase } from '../../types/api'

type Outcome =
  | { kind: 'error'; message: string }
  /** Mất phản hồi: đã đối chiếu danh sách để biết database có được ghi nhận không. */
  | { kind: 'unknown'; name: string; found: Database | null; checked: boolean }

function UnknownOutcome({
  outcome,
  checking,
  onCheck,
}: {
  outcome: Extract<Outcome, { kind: 'unknown' }>
  checking: boolean
  onCheck: () => void
}) {
  const { found, name, checked } = outcome
  return (
    <Alert tone="warning" title="Chưa nhận được phản hồi từ máy chủ" live focusOnMount>
      {found ? (
        <>
          <p>
            Máy chủ đã ghi nhận <code className="font-mono font-semibold">{name}</code>. Đừng tạo
            lại. Khi database hoạt động, mở trang chi tiết và đặt lại mật khẩu để nhận mật khẩu mới.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <DatabaseStatusBadge status={found.status} />
            <Link to={`/databases/${found.id}`} className="font-semibold underline underline-offset-2">
              Xem chi tiết
            </Link>
          </div>
        </>
      ) : (
        <>
          <p>
            {checked
              ? `Chưa thấy ${name} trong danh sách của bạn. Máy chủ có thể vẫn đang xử lý, hãy kiểm tra lại trước khi tạo lần nữa.`
              : `Chưa đối chiếu được ${name} với danh sách của bạn. Hãy kiểm tra lại trước khi tạo lần nữa.`}
          </p>
          <Button variant="secondary" className="mt-3" loading={checking} onClick={onCheck}>
            Kiểm tra lại
          </Button>
        </>
      )}
    </Alert>
  )
}

export function CreateDatabasePage() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [credentials, setCredentials] = useState<ProvisionedDatabase | null>(null)
  const [doneId, setDoneId] = useState<number | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  async function reconcile(target: string) {
    try {
      const found = (await listDatabases()).find((db) => db.databaseName === target) ?? null
      setOutcome({ kind: 'unknown', name: target, found, checked: true })
    } catch {
      setOutcome({ kind: 'unknown', name: target, found: null, checked: false })
    }
  }

  const submit = useAction(async () => {
    const found = collectErrors({
      databaseName: validateDatabaseName(name),
      displayName: validateDisplayName(displayName),
    })
    setErrors(found)
    setOutcome(null)
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current)
    try {
      const label = displayName.trim()
      setCredentials(
        await createDatabase({ databaseName: name, ...(label && { displayName: label }) }),
      )
    } catch (cause) {
      const error = toApiError(cause)
      if (error.outcomeUnknown) return reconcile(name)
      setErrors(error.fieldErrors)
      setOutcome({ kind: 'error', message: error.message })
    }
  })
  const check = useAction(reconcile)
  useLeaveGuard(submit.pending || credentials !== null)

  // Đặt sau useLeaveGuard để chốt chặn được gỡ trước khi chuyển trang.
  useEffect(() => {
    if (doneId !== null) void navigate(`/databases/${doneId}`, { replace: true })
  }, [doneId, navigate])

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void submit.run()
  }

  const nameError = errors.databaseName ?? (name ? validateDatabaseName(name) : undefined)

  return (
    <div className="max-w-2xl">
      <PageHeader title="Tạo database" back={{ to: '/databases', label: 'Database của tôi' }} />
      <div className="space-y-6">
        {!submit.pending && outcome?.kind === 'error' && (
          <Alert tone="error" title="Chưa tạo được database" live focusOnMount>
            {outcome.message}
          </Alert>
        )}
        {!submit.pending && outcome?.kind === 'unknown' && (
          <UnknownOutcome
            outcome={outcome}
            checking={check.pending}
            onCheck={() => void check.run(outcome.name)}
          />
        )}
        <Card>
          <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5 p-5">
            <Field
              label="Tên database"
              value={name}
              error={nameError}
              maxLength={DB_NAME_MAX}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className="font-mono"
              hint={`Chữ thường không dấu, số và dấu gạch dưới, bắt đầu bằng chữ. Không đổi được sau khi tạo. ${name.length}/${DB_NAME_MAX}`}
              onChange={(event) => {
                setName(event.target.value)
                setErrors({})
              }}
            />
            <Field
              label="Tên hiển thị (không bắt buộc)"
              value={displayName}
              error={errors.displayName}
              maxLength={DISPLAY_NAME_MAX}
              autoComplete="off"
              hint="Tên dễ nhớ, có thể dùng tiếng Việt có dấu."
              onChange={(event) => setDisplayName(event.target.value)}
            />
            <div className="flex flex-col gap-2 pt-2 sm:flex-row">
              <Button type="submit" loading={submit.pending}>
                Tạo database
              </Button>
              <Link to="/databases" className={buttonClass('secondary')}>
                Hủy
              </Link>
            </div>
          </form>
        </Card>
      </div>

      {submit.pending && !credentials && (
        <Dialog title="Đang tạo database" dismissible={false}>
          <p role="status" className="text-sm leading-relaxed">
            Hệ thống đang tạo <code className="font-mono font-semibold break-all">{name}</code> và
            tài khoản kết nối. Vui lòng giữ trang này mở: mật khẩu chỉ hiện một lần khi hoàn tất.
          </p>
        </Dialog>
      )}
      {credentials && (
        <CredentialsDialog
          title="Đã tạo database"
          credentials={credentials}
          onClose={() => {
            setDoneId(credentials.id)
            setCredentials(null)
          }}
        />
      )}
    </div>
  )
}
