import { useEffect, useEffectEvent, useState } from 'react'

const INTERVAL = 5_000
const LIMIT = 120_000

/**
 * Tải lại định kỳ khi database ở trạng thái trung gian.
 * Dừng sau 2 phút vì backend chưa tự xử lý trạng thái bị kẹt.
 */
export function usePolling(active: boolean, callback: () => void) {
  const [round, setRound] = useState(0)
  const [stopped, setStopped] = useState(false)
  const onTick = useEffectEvent(callback)

  useEffect(() => {
    if (!active) return
    const startedAt = Date.now()
    const timer = setInterval(() => {
      if (Date.now() - startedAt >= LIMIT) {
        clearInterval(timer)
        setStopped(true)
      } else if (document.visibilityState === 'visible') {
        onTick()
      }
    }, INTERVAL)
    return () => {
      clearInterval(timer)
      setStopped(false)
    }
  }, [active, round])

  return { stopped: active && stopped, restart: () => setRound((value) => value + 1) }
}
