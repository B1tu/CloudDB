import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Toaster } from 'react-hot-toast'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { AuthProvider } from '../auth/AuthProvider'
import { routes } from '../routes'
import { PASSWORD } from './fixtures'

export function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  const user = userEvent.setup()
  render(
    <AuthProvider>
      <RouterProvider router={router} />
      <Toaster />
    </AuthProvider>,
  )
  return { router, user }
}

/** Mở một đường dẫn cần đăng nhập, đăng nhập rồi quay lại đúng đường dẫn đó. */
export async function renderAs(email: string, path: string) {
  const app = renderApp(path)
  await app.user.type(await screen.findByLabelText('Email'), email)
  await app.user.type(screen.getByLabelText('Mật khẩu'), PASSWORD)
  await app.user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
  return app
}
