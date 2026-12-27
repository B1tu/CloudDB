import type { useApi } from '../hooks/useApi'
import type { useListParams } from '../hooks/useListParams'
import type { Page } from '../types/api'
import { Alert } from './ui/Alert'
import { Button } from './ui/Button'
import { DataTable, type Column } from './ui/DataTable'
import { Pagination } from './ui/Pagination'
import { EmptyState, ErrorState, LoadingRows } from './ui/States'

interface PagedTableProps<T> {
  caption: string
  columns: Column<T>[]
  list: ReturnType<typeof useApi<Page<T>>>
  params: ReturnType<typeof useListParams>
}

/** Bảng phân trang phía server của khu vực quản trị, gồm đủ trạng thái tải, lỗi, rỗng. */
export function PagedTable<T extends { id: number }>({
  caption,
  columns,
  list,
  params,
}: PagedTableProps<T>) {
  const { data, error, pending, reload } = list

  if (error && !pending && !data) return <ErrorState error={error} onRetry={reload} />
  if (!data) return <LoadingRows rows={8} />
  if (data.items.length === 0) {
    // Trang vượt quá số trang hiện có, ví dụ dữ liệu vừa giảm.
    if (data.totalElements > 0) {
      return (
        <EmptyState
          title="Trang này không còn dữ liệu"
          action={
            <Button variant="secondary" onClick={() => params.setPage(0)}>
              Về trang đầu
            </Button>
          }
        />
      )
    }
    return (
      <EmptyState
        title="Không có kết quả phù hợp"
        action={
          <Button variant="secondary" onClick={params.clear}>
            Xóa bộ lọc
          </Button>
        }
      />
    )
  }
  return (
    <>
      {error && !pending && (
        <div className="p-5">
          <Alert tone="error" live>
            {error.message} Dữ liệu bên dưới có thể đã cũ.
          </Alert>
        </div>
      )}
      <DataTable
        caption={caption}
        columns={columns}
        rows={data.items}
        rowKey={(row) => row.id}
        busy={pending}
      />
      <Pagination data={data} busy={pending} onPage={params.setPage} onSize={params.setSize} />
    </>
  )
}
