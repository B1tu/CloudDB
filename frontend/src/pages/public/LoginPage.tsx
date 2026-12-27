import { useRef, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { toApiError, type ApiError } from '../../api/errors'
import { useAuth } from '../../auth/context'
import { safeReturnPath } from '../../auth/returnPath'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { useAction } from '../../hooks/useAction'
import { collectErrors, focusFirstInvalid } from '../../lib/form'
import { validateEmail, validateLoginPassword } from '../../lib/validation'

function Notice() {
  const { endReason } = useAuth()
  const { state } = useLocation() as { state: { registered?: boolean } | null }

  if (state?.registered) {
    return <Alert tone="success">Đã tạo tài khoản. Đăng nhập để bắt đầu.</Alert>
  }
  if (endReason === 'expired') {
    return (
      <Alert tone="warning">
        Phiên đăng nhập đã hết hạn hoặc tài khoản không còn hoạt động. Vui lòng đăng nhập lại.
      </Alert>
    )
  }
  if (endReason === 'logout') return <Alert>Bạn đã đăng xuất.</Alert>
  if (safeReturnPath(state)) {
    return (
      <Alert>
        Vui lòng đăng nhập để tiếp tục. Để bảo vệ tài khoản, phiên đăng nhập không được giữ lại khi
        tải lại trang.
      </Alert>
    )
  }
  return null
}

export function LoginPage() {
  const { login } = useAuth()
  const location = useLocation()
  const [email, setEmail] = useState<string>(
    () => (location.state as { email?: string } | null)?.email ?? '',
  )
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<ApiError | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const submit = useAction(async () => {
    const found = collectErrors({
      email: validateEmail(email),
      password: validateLoginPassword(password),
    })
    setErrors(found)
    setFailure(null)
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current)
    try {
      // Thành công thì GuestOnly tự chuyển vào ứng dụng.
      await login({ email: email.trim(), password })
    } catch (cause) {
      const error = toApiError(cause)
      setErrors(error.fieldErrors)
      setFailure(error)
    }
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void submit.run()
  }

  return (
    <>
      <title>Đăng nhập · CloudDB</title>
      <h1 className="text-2xl font-bold">Đăng nhập</h1>
      <div className="mt-6 space-y-5">
        {failure ? (
          <Alert tone="error" live>
            {failure.message}
            {failure.status === 403 && ' Hãy liên hệ quản trị viên để mở khóa.'}
          </Alert>
        ) : (
          <Notice />
        )}
        <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
          <Field
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            error={errors.email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Field
            label="Mật khẩu"
            type="password"
            autoComplete="current-password"
            value={password}
            error={errors.password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Button type="submit" loading={submit.pending} className="w-full">
            Đăng nhập
          </Button>
        </form>
        <p className="text-sm text-muted">
          Chưa có tài khoản?{' '}
          <Link to="/register" className="font-semibold text-primary underline underline-offset-2">
            Đăng ký
          </Link>
        </p>
      </div>
    </>
  )
}
