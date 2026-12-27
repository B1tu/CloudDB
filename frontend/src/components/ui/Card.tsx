import type { ReactNode } from 'react'

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-surface">
      {title && <h2 className="border-b border-border px-5 py-4 font-semibold">{title}</h2>}
      {children}
    </section>
  )
}

export function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex flex-col rounded-xl border border-border bg-surface px-5 py-4">
      <dt className="text-sm font-medium text-muted">{label}</dt>
      <dd className="mt-1 text-2xl font-bold">{value}</dd>
      {hint && <dd className="mt-1 text-xs text-muted">{hint}</dd>}
    </div>
  )
}

/** Danh sách thuộc tính của trang chi tiết. */
export function DetailList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-border">
      {items.map((item) => (
        <div key={item.label} className="gap-4 px-5 py-3 sm:grid sm:grid-cols-[11rem_1fr]">
          <dt className="text-sm font-medium text-muted">{item.label}</dt>
          <dd className="mt-1 min-w-0 text-sm wrap-anywhere sm:mt-0">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
