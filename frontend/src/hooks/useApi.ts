import { useEffect, useEffectEvent, useState } from 'react'
import { ApiError, toApiError } from '../api/errors'

interface State<T> {
  token: string
  key: string
  data?: T
  error?: ApiError
}

interface Options {
  enabled?: boolean
  /** Giữ dữ liệu cũ trên màn hình khi đổi key (đổi trang, đổi bộ lọc). */
  keepPrevious?: boolean
}

/** Gọi API đọc: hủy request cũ khi đổi key, giữ dữ liệu khi tải lại. */
export function useApi<T>(
  key: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  { enabled = true, keepPrevious = false }: Options = {},
) {
  const [round, setRound] = useState(0)
  const [state, setState] = useState<State<T>>({ token: '', key: '' })
  const token = `${key}#${round}`
  const onFetch = useEffectEvent(fetcher)

  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    onFetch(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted) setState({ token, key, data })
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return
        const error = toApiError(cause)
        setState((previous) => ({
          token,
          key,
          error,
          // Tài nguyên không còn thì không hiển thị dữ liệu cũ.
          data: previous.key === key && error.status !== 404 ? previous.data : undefined,
        }))
      },
    )
    return () => controller.abort()
  }, [enabled, key, token])

  const current = state.key === key
  return {
    data: current || keepPrevious ? state.data : undefined,
    error: current ? state.error : undefined,
    pending: enabled && state.token !== token,
    reload: () => setRound((value) => value + 1),
    setData: (data: T) => setState({ token, key, data }),
  }
}
