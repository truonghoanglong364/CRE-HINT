// Đo độ trễ HTTP (p50/p95) của các API đọc chính trên server chạy cục bộ với dữ liệu seed.
// Chạy: SEED_PASSWORD=<mật khẩu> npm run seed && SEED_PASSWORD=<mật khẩu> node scripts/bench-api.js [soLan] [baseUrl]
// Mặc định khởi động server trong tiến trình này trên CSDL hiện tại (backend/cre_hint.db).
const N = Number(process.argv[2]) || 200
const DEMO_PASSWORD = process.env.SEED_PASSWORD // cùng mật khẩu đã dùng khi chạy seed.js
if (!DEMO_PASSWORD) { console.error('Đặt SEED_PASSWORD giống lúc chạy npm run seed.'); process.exit(1) }

function pct(sorted, p) {
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)]
}

async function run(base) {
  const login = async (identifier) => (await (await fetch(`${base}/api/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ identifier, password: DEMO_PASSWORD }),
  })).json()).token
  const doctor = await login('doctor@demo.vn')
  const patient = await login('BN0001')
  const cases = [
    ['GET /api/visits/queue (bác sĩ)', '/api/visits/queue', doctor],
    ['GET /api/patients (bác sĩ)', '/api/patients', doctor],
    ['GET /api/visits/mine (bệnh nhân)', '/api/visits/mine', patient],
    ['GET /api/medications/mine (bệnh nhân)', '/api/medications/mine', patient],
  ]
  console.log(`| API | n | p50 (ms) | p95 (ms) | max (ms) |\n|---|---|---|---|---|`)
  for (const [label, path, token] of cases) {
    const times = []
    for (let i = 0; i < N; i++) {
      const t0 = performance.now()
      const res = await fetch(base + path, { headers: { Authorization: `Bearer ${token}` } })
      await res.arrayBuffer()
      if (!res.ok) throw new Error(`${path} → ${res.status}`)
      times.push(performance.now() - t0)
    }
    times.sort((a, b) => a - b)
    console.log(`| ${label} | ${N} | ${pct(times, 50).toFixed(1)} | ${pct(times, 95).toFixed(1)} | ${times.at(-1).toFixed(1)} |`)
  }
}

;(async () => {
  if (process.argv[3]) return run(process.argv[3])
  process.env.NODE_ENV = process.env.NODE_ENV || 'test'
  const { start } = require('../server')
  const server = await start({ port: 0 })
  try { await run(`http://127.0.0.1:${server.address().port}`) } finally { server.close() }
})()
