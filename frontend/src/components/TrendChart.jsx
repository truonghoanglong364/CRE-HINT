// Biểu đồ đường nhỏ vẽ từ các lần đo sinh hiệu thật (không cần thư viện ngoài).
const METRICS = {
  weight: { label: 'Cân nặng', unit: 'kg' },
  systolic: { label: 'Huyết áp tâm thu', unit: 'mmHg' },
  heartRate: { label: 'Nhịp tim', unit: 'lần/phút' },
  spo2: { label: 'SpO₂', unit: '%' },
}

const parseDate = (value) => new Date(value.includes('T') ? value : `${value.replace(' ', 'T')}Z`)
const shortDate = (value) => parseDate(value).toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })

function TrendChart({ records, metric = 'weight', limit = 10, threshold }) {
  const { label, unit } = METRICS[metric]
  const points = [...records].slice(0, limit).reverse().filter((r) => r[metric] != null)
  if (points.length < 2) {
    return <p className="trend-empty">{label}: cần ít nhất 2 lần đo để vẽ biểu đồ (hiện có {points.length}).</p>
  }

  const width = 520
  const height = 170
  const pad = { top: 24, right: 24, bottom: 26, left: 40 }
  const values = points.map((r) => r[metric])
  if (threshold != null) values.push(threshold)
  const span = Math.max(...values) - Math.min(...values) || 1
  const min = Math.min(...values) - span * 0.15
  const max = Math.max(...values) + span * 0.15
  const x = (i) => pad.left + (i / (points.length - 1)) * (width - pad.left - pad.right)
  const y = (v) => pad.top + ((max - v) / (max - min)) * (height - pad.top - pad.bottom)

  return (
    <figure className="trend-chart">
      <figcaption>{label} ({unit}), {points.length} lần đo gần nhất</figcaption>
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${label}: ${points.map((r) => `${shortDate(r.createdAt)} ${r[metric]} ${unit}`).join(', ')}`}>
        <line x1={pad.left} x2={width - pad.right} y1={height - pad.bottom} y2={height - pad.bottom} className="trend-axis" />
        {threshold != null && (
          <>
            <line x1={pad.left} x2={width - pad.right} y1={y(threshold)} y2={y(threshold)} className="trend-threshold" />
            <text x={pad.left} y={y(threshold) - 5} className="trend-threshold-label">Ngưỡng {threshold}</text>
          </>
        )}
        <polyline points={points.map((r, i) => `${x(i)},${y(r[metric])}`).join(' ')} className="trend-line" />
        {points.map((r, i) => (
          <g key={r.id ?? i}>
            <circle cx={x(i)} cy={y(r[metric])} r="4" className="trend-dot" />
            <text x={x(i)} y={y(r[metric]) - 9} textAnchor="middle" className="trend-value">{r[metric]}</text>
            <text x={x(i)} y={height - 8} textAnchor="middle" className="trend-date">{shortDate(r.createdAt)}</text>
          </g>
        ))}
      </svg>
    </figure>
  )
}

export default TrendChart
