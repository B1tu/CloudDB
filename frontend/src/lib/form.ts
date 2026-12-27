/** Đưa focus tới trường lỗi đầu tiên sau khi React cập nhật giao diện. */
export function focusFirstInvalid(form: HTMLFormElement | null) {
  requestAnimationFrame(() => {
    form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  })
}

/** Bỏ các trường hợp lệ (undefined) khỏi kết quả kiểm tra. */
export function collectErrors(checks: Record<string, string | undefined>) {
  return Object.fromEntries(
    Object.entries(checks).filter((entry): entry is [string, string] => Boolean(entry[1])),
  )
}
