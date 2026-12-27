/** Backend trả LocalDateTime không có múi giờ: giữ nguyên giá trị, không quy đổi. */
export function formatDateTime(value: string | null | undefined) {
  const match = value?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/)
  if (!match) return '—'
  const [, year, month, day, hour, minute] = match
  return `${day}/${month}/${year} ${hour}:${minute}`
}

const numberFormat = new Intl.NumberFormat('vi-VN')

export function formatNumber(value: number) {
  return numberFormat.format(value)
}

export function formatBytes(bytes: number) {
  const units = ['byte', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1
  return `${value.toLocaleString('vi-VN', { maximumFractionDigits: digits })} ${units[unit]}`
}
