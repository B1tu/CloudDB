import { useRef, useState } from 'react'

/** Chạy thao tác ghi, chặn gọi lần hai khi lần đầu chưa xong. */
export function useAction<Args extends unknown[]>(action: (...args: Args) => Promise<void>) {
  const busy = useRef(false)
  const [pending, setPending] = useState(false)

  async function run(...args: Args) {
    if (busy.current) return
    busy.current = true
    setPending(true)
    try {
      await action(...args)
    } finally {
      busy.current = false
      setPending(false)
    }
  }

  return { run, pending }
}
