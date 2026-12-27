// Trên Windows, terminal có thể mở ở "e:\..." thay vì "E:\...". Khi đó Node nạp Vitest hai lần
// và báo "failed to find the runner". Chuẩn hóa đường dẫn trước khi chạy để tránh lỗi này.
import { spawnSync } from 'node:child_process'
import { realpathSync } from 'node:fs'
import { join } from 'node:path'

const cwd = realpathSync.native('.')
const { status } = spawnSync(
  process.execPath,
  [join(cwd, 'node_modules/vitest/vitest.mjs'), ...process.argv.slice(2)],
  { cwd, stdio: 'inherit' },
)
process.exit(status ?? 1)
