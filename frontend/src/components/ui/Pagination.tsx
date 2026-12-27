import { ChevronLeft, ChevronRight } from 'lucide-react'
import { formatNumber } from '../../lib/format'
import type { Page } from '../../types/api'
import { Button } from './Button'
import { PAGE_SIZES } from './pageSizes'

interface PaginationProps {
  data: Page<unknown>
  busy: boolean
  onPage: (page: number) => void
  onSize: (size: number) => void
}

export function Pagination({ data, busy, onPage, onSize }: PaginationProps) {
  const { page, size, totalElements, totalPages, items } = data
  const first = page * size + 1
  return (
    <nav
      aria-label="Phân trang"
      className="flex flex-col items-center justify-between gap-4 border-t border-border px-5 py-4 text-sm sm:flex-row"
    >
      <p className="text-muted" aria-live="polite">
        {formatNumber(first)}–{formatNumber(first + items.length - 1)} trong{' '}
        {formatNumber(totalElements)} kết quả
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <label className="flex items-center gap-2 text-muted">
          Mỗi trang
          <select
            value={size}
            onChange={(event) => onSize(Number(event.target.value))}
            className="h-11 rounded-lg border border-control bg-surface px-2 text-foreground"
          >
            {PAGE_SIZES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            className="px-3"
            aria-label="Trang trước"
            disabled={busy || page === 0}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
          </Button>
          <span className="whitespace-nowrap">
            Trang {page + 1}/{totalPages}
          </span>
          <Button
            variant="secondary"
            className="px-3"
            aria-label="Trang sau"
            disabled={busy || page + 1 >= totalPages}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </nav>
  )
}
