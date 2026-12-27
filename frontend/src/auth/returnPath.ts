/** Chỉ chấp nhận đường dẫn nội bộ để tránh chuyển hướng ra trang ngoài. */
export function safeReturnPath(state: unknown): string | null {
  if (typeof state !== 'object' || state === null || !('from' in state)) return null
  const { from } = state
  return typeof from === 'string' && /^\/(?![/\\])/.test(from) ? from : null
}
