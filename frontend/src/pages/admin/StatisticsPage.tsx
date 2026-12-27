import { RefreshCw } from 'lucide-react'
import { Bar, BarChart, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { getStatistics } from '../../api/admin'
import { Alert } from '../../components/ui/Alert'
import { Button } from '../../components/ui/Button'
import { Card, StatTile } from '../../components/ui/Card'
import { PageHeader } from '../../components/ui/PageHeader'
import { EmptyState, ErrorState, LoadingRows } from '../../components/ui/States'
import { useApi } from '../../hooks/useApi'
import { formatNumber } from '../../lib/format'
import type { Statistics } from '../../types/api'

function statusBreakdown(stats: Statistics) {
  const { totalDatabases, activeDatabases, failedDatabases, deleteFailedDatabases } = stats
  return [
    { name: 'Hoạt động', value: activeDatabases, color: '#15803d' },
    { name: 'Cấp phát lỗi', value: failedDatabases, color: '#b91c1c' },
    { name: 'Xóa lỗi', value: deleteFailedDatabases, color: '#c2410c' },
    {
      name: 'Đang xử lý',
      // API không đếm riêng các trạng thái trung gian; các số được đếm lần lượt nên có thể lệch.
      value: Math.max(0, totalDatabases - activeDatabases - failedDatabases - deleteFailedDatabases),
      color: '#0369a1',
    },
  ]
}

function StatusChart({ stats }: { stats: Statistics }) {
  const rows = statusBreakdown(stats)
  if (stats.totalDatabases === 0) return <EmptyState title="Chưa có database nào" />
  return (
    <div className="p-5">
      <div className="h-52" aria-hidden="true">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 0, right: 48, bottom: 0, left: 0 }}
            accessibilityLayer={false}
          >
            <XAxis type="number" hide domain={[0, 'dataMax']} />
            <YAxis
              type="category"
              dataKey="name"
              width={104}
              axisLine={{ stroke: '#cbd5e1' }}
              tickLine={false}
              tick={{ fill: '#0f172a', fontSize: 14 }}
            />
            <Tooltip
              cursor={{ fill: '#f1f5f9' }}
              formatter={(value) => [
                `${formatNumber(Number(value))} (${((Number(value) / stats.totalDatabases) * 100).toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%)`,
                'Số bản ghi',
              ]}
            />
            <Bar dataKey="value" barSize={20} radius={[0, 4, 4, 0]} isAnimationActive={false}>
              {rows.map((row) => (
                <Cell key={row.name} fill={row.color} />
              ))}
              <LabelList
                dataKey="value"
                position="right"
                fill="#0f172a"
                fontSize={14}
                formatter={(value) => formatNumber(Number(value))}
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <table className="sr-only">
        <caption>Số bản ghi database theo trạng thái</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.name}>
              <th scope="row">{row.name}</th>
              <td>{formatNumber(row.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function StatisticsPage() {
  const statistics = useApi('statistics', getStatistics)
  const { data, error, pending, reload } = statistics

  return (
    <>
      <PageHeader
        title="Tổng quan hệ thống"
        action={
          <Button variant="secondary" loading={pending} onClick={reload}>
            {!pending && <RefreshCw className="size-4" aria-hidden="true" />}
            Làm mới
          </Button>
        }
      />
      {!data ? (
        <Card>
          {error && !pending ? <ErrorState error={error} onRetry={reload} /> : <LoadingRows />}
        </Card>
      ) : (
        <div className="space-y-8">
          {error && !pending && (
            <Alert tone="error" title="Chưa cập nhật được số liệu" live>
              {error.message} Số liệu bên dưới có thể đã cũ.
            </Alert>
          )}
          <section aria-labelledby="stats-databases">
            <h2 id="stats-databases" className="mb-3 text-lg font-semibold">
              Database
            </h2>
            <dl className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5 lg:gap-4">
              <StatTile
                label="Tổng bản ghi"
                value={formatNumber(data.totalDatabases)}
                hint="Gồm cả bản ghi lỗi"
              />
              <StatTile
                label="Đang hoạt động"
                value={formatNumber(data.activeDatabases)}
                hint="Sẵn sàng kết nối"
              />
              <StatTile
                label="Cấp phát lỗi"
                value={formatNumber(data.failedDatabases)}
                hint="Cần đối chiếu"
              />
              <StatTile
                label="Xóa lỗi"
                value={formatNumber(data.deleteFailedDatabases)}
                hint="Chủ database có thể thử lại"
              />
              <StatTile
                label="Hạn mức"
                value={formatNumber(data.maxDatabasesPerUser)}
                hint="Database mỗi tài khoản"
              />
            </dl>
            <Card title="Bản ghi database theo trạng thái">
              <StatusChart stats={data} />
            </Card>
          </section>
          <section aria-labelledby="stats-users">
            <h2 id="stats-users" className="mb-3 text-lg font-semibold">
              Tài khoản
            </h2>
            <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
              <StatTile label="Tổng tài khoản" value={formatNumber(data.totalUsers)} />
              <StatTile label="Hoạt động" value={formatNumber(data.activeUsers)} />
              <StatTile label="Đã khóa" value={formatNumber(data.disabledUsers)} />
              <StatTile label="Quản trị viên" value={formatNumber(data.admins)} />
            </dl>
          </section>
        </div>
      )}
    </>
  )
}
