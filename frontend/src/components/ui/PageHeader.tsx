import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'

interface PageHeaderProps {
  title: string
  description?: ReactNode
  action?: ReactNode
  back?: { to: string; label: string }
  mono?: boolean
}

export function PageHeader({ title, description, action, back, mono }: PageHeaderProps) {
  return (
    <header className="mb-6">
      <title>{`${title} · CloudDB`}</title>
      {back && (
        <Link
          to={back.to}
          className="mb-2 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className={`text-2xl font-bold wrap-anywhere ${mono ? 'font-mono' : ''}`}>{title}</h1>
          {description && <div className="mt-1 text-sm text-muted">{description}</div>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  )
}
