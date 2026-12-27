import { useSearchParams } from 'react-router'
import { PAGE_SIZES } from '../components/ui/pageSizes'

/** Bộ lọc và phân trang nằm trên URL để Back/Forward và chia sẻ đường dẫn hoạt động. */
export function useListParams() {
  const [params, setParams] = useSearchParams()
  const page = Number(params.get('page'))
  const size = Number(params.get('size'))

  function update(name: string, value: string, replace: boolean) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(name, value)
        else next.delete(name)
        // Đổi bộ lọc hay cỡ trang thì quay về trang đầu.
        if (name !== 'page') next.delete('page')
        return next
      },
      { replace },
    )
  }

  return {
    page: Number.isInteger(page) && page > 0 && page < 1_000_000 ? page : 0,
    size: PAGE_SIZES.includes(size) ? size : PAGE_SIZES[0],
    text: (name: string) => (params.get(name) ?? '').slice(0, 255),
    /** Giá trị lạ trên URL bị bỏ qua để không gửi tham số sai lên API. */
    choice: (name: string, allowed: readonly string[]) => {
      const value = params.get(name) ?? ''
      return allowed.includes(value) ? value : ''
    },
    setText: (name: string, value: string) => update(name, value, true),
    setChoice: (name: string, value: string) => update(name, value, false),
    setPage: (value: number) => update('page', value ? String(value) : '', false),
    setSize: (value: number) =>
      update('size', value === PAGE_SIZES[0] ? '' : String(value), false),
    clear: () => setParams({}),
  }
}
