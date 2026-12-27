import { ArrowRight, Gauge, KeyRound, ShieldCheck, Trash2 } from 'lucide-react'
import { Link } from 'react-router'
import { homePath, useAuth } from '../../auth/context'
import { buttonClass } from '../../components/ui/buttonClass'

const STEPS = [
  { title: 'Đặt tên database', text: 'Dùng chữ thường không dấu, số và dấu gạch dưới.' },
  {
    title: 'Hệ thống cấp phát',
    text: 'CloudDB tạo database cùng một tài khoản PostgreSQL riêng cho database đó.',
  },
  {
    title: 'Lưu thông tin kết nối',
    text: 'Username và mật khẩu hiện ngay sau khi tạo. Mật khẩu chỉ hiện một lần.',
  },
]

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Tách biệt giữa các database',
    text: 'Quyền kết nối công khai bị thu hồi, nên tài khoản của database này mặc định không vào được database khác.',
  },
  {
    icon: KeyRound,
    title: 'Đặt lại mật khẩu',
    text: 'Mất hoặc lộ mật khẩu? Tạo mật khẩu mới, mật khẩu cũ ngừng dùng được.',
  },
  {
    icon: Gauge,
    title: 'Theo dõi dung lượng',
    text: 'Xem trạng thái và dung lượng hiện tại, đọc trực tiếp từ PostgreSQL.',
  },
  {
    icon: Trash2,
    title: 'Xóa có xác nhận',
    text: 'Phải nhập lại đúng tên database trước khi xóa vĩnh viễn.',
  },
]

export function LandingPage() {
  const { user } = useAuth()
  return (
    <>
      <title>CloudDB · PostgreSQL riêng cho từng dự án</title>
      <section className="on-navy bg-sidebar text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:py-20">
          <div>
            <h1 className="text-3xl leading-tight font-bold sm:text-4xl lg:text-5xl lg:leading-tight">
              Database PostgreSQL riêng cho từng dự án
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-slate-200">
              Đặt tên, bấm tạo và nhận tài khoản kết nối. CloudDB lo phần tạo database, phân quyền
              và quản lý mật khẩu trên máy chủ AWS EC2.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {user ? (
                <Link
                  to={homePath(user)}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-accent px-6 font-semibold text-sidebar hover:bg-teal-300"
                >
                  Vào bảng điều khiển
                  <ArrowRight className="size-5" aria-hidden="true" />
                </Link>
              ) : (
                <>
                  <Link
                    to="/register"
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-accent px-6 font-semibold text-sidebar hover:bg-teal-300"
                  >
                    Tạo tài khoản
                    <ArrowRight className="size-5" aria-hidden="true" />
                  </Link>
                  <Link
                    to="/login"
                    className="inline-flex min-h-12 items-center justify-center rounded-lg border border-slate-400 px-6 font-semibold hover:bg-sidebar-hover"
                  >
                    Đăng nhập
                  </Link>
                </>
              )}
            </div>
          </div>
          <figure className="min-w-0 rounded-xl border border-white/20 bg-[#071529]">
            <figcaption className="border-b border-white/15 px-5 py-3 text-sm text-slate-300">
              Kết nối bằng công cụ PostgreSQL quen thuộc
            </figcaption>
            <pre className="overflow-x-auto p-5 font-mono text-sm leading-7 text-slate-100">
              <code>
                <span className="text-accent">PGSSLMODE=verify-full psql</span> \{'\n'}
                {'  '}--host=<span className="text-slate-300">clouddb-b1tu.duckdns.org</span> \{'\n'}
                {'  '}--dbname=<span className="text-slate-300">{'<tên bạn đặt>'}</span> \{'\n'}
                {'  '}--username=<span className="text-slate-300">{'<CloudDB cấp>'}</span>
              </code>
            </pre>
          </figure>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <h2 className="text-2xl font-bold sm:text-3xl">Từ tên database đến kết nối trong 3 bước</h2>
        <ol className="mt-8 grid gap-8 md:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="border-t-2 border-primary pt-4">
              <span className="font-mono text-sm font-semibold text-primary">Bước {index + 1}</span>
              <h3 className="mt-2 text-lg font-semibold">{step.title}</h3>
              <p className="mt-2 leading-relaxed text-muted">{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
          <h2 className="text-2xl font-bold sm:text-3xl">Quản lý trọn vòng đời database</h2>
          <ul className="mt-8 grid gap-x-12 gap-y-8 md:grid-cols-2">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary">
                  <Icon className="size-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="text-lg font-semibold">{title}</h3>
                  <p className="mt-1 leading-relaxed text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {!user && (
        <section className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-4 py-14 sm:px-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h2 className="text-2xl font-bold">Bắt đầu với database đầu tiên</h2>
            <p className="mt-2 text-muted">Bạn cần họ tên, email và một mật khẩu.</p>
          </div>
          <Link to="/register" className={buttonClass('primary')}>
            Tạo tài khoản
          </Link>
        </section>
      )}
    </>
  )
}
