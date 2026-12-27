import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { register } from '../../api/auth'
import { toApiError } from '../../api/errors'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { useAction } from '../../hooks/useAction'
import { collectErrors, focusFirstInvalid } from '../../lib/form'
import { validateEmail, validateFullName, validateNewPassword } from '../../lib/validation'

export function RegisterPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState({ fullName: '', email: '', password: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [failure, setFailure] = useState<string | null>(null)
  const formRef = useRef<HTMLFormElement>(null)

  const submit = useAction(async () => {
    const found = collectErrors({
      fullName: validateFullName(values.fullName),
      email: validateEmail(values.email),
      password: validateNewPassword(values.password),
    })
    setErrors(found)
    setFailure(null)
    if (Object.keys(found).length > 0) return focusFirstInvalid(formRef.current)
    try {
      const account = await register({
        fullName: values.fullName.trim(),
        email: values.email.trim(),
        password: values.password,
      })
      await navigate('/login', { state: { registered: true, email: account.email } })
    } catch (cause) {
      const error = toApiError(cause)
      setErrors(error.fieldErrors)
      setFailure(
        error.outcomeUnknown
          ? `${error.message} Tài khoản có thể đã được tạo: hãy thử đăng nhập trước khi đăng ký lại.`
          : error.message,
      )
    }
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    void submit.run()
  }

  function bind(name: keyof typeof values) {
    return {
      value: values[name],
      error: errors[name],
      onChange: (event: { target: { value: string } }) =>
        setValues((current) => ({ ...current, [name]: event.target.value })),
    }
  }

  return (
    <>
      <title>Đăng ký · CloudDB</title>
      <h1 className="text-2xl font-bold">Tạo tài khoản</h1>
      <div className="mt-6 space-y-5">
        {failure && (
          <Alert tone="error" live>
            {failure}
          </Alert>
        )}
        <form ref={formRef} onSubmit={handleSubmit} noValidate className="space-y-5">
          <Field label="Họ tên" autoComplete="name" {...bind('fullName')} />
          <Field label="Email" type="email" autoComplete="email" {...bind('email')} />
          <Field
            label="Mật khẩu"
            type="password"
            autoComplete="new-password"
            hint="Từ 8 đến 72 ký tự. Chữ có dấu tính nhiều hơn một ký tự."
            {...bind('password')}
          />
          <Button type="submit" loading={submit.pending} className="w-full">
            Tạo tài khoản
          </Button>
        </form>
        <p className="text-sm text-muted">
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-primary underline underline-offset-2">
            Đăng nhập
          </Link>
        </p>
      </div>
    </>
  )
}
