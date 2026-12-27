import { Database, KeyRound, ShieldCheck } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { ApiHealth } from '../components/ApiHealth'
import { Logo } from '../components/Logo'

const POINTS = [
  { icon: Database, text: 'Mỗi database PostgreSQL có tài khoản truy cập riêng.' },
  { icon: ShieldCheck, text: 'Tài khoản của database này không kết nối được sang database khác.' },
  { icon: KeyRound, text: 'Mật khẩu chỉ hiện một lần và có thể đặt lại khi cần.' },
]

export function AuthLayout() {
  return (
    <div className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-[2fr_3fr] lg:grid-rows-1">
      <aside className="on-navy flex flex-col bg-sidebar px-4 py-3 text-white sm:px-6 lg:p-10">
        <Link to="/" aria-label="CloudDB, trang chủ" className="self-start rounded-lg">
          <Logo inverted />
        </Link>
        <ul className="my-auto hidden max-w-sm space-y-6 lg:block">
          {POINTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex gap-4 leading-relaxed text-slate-200">
              <Icon className="mt-0.5 size-6 shrink-0 text-accent" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
        <div className="-mx-3 hidden lg:block">
          <ApiHealth />
        </div>
      </aside>
      <main className="flex items-start justify-center px-4 py-8 sm:items-center sm:px-6">
        <div className="w-full max-w-md">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
