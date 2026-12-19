// Đo thời gian truy vấn hàng đợi theo ngày trên CSDL SQLite cục bộ có N lượt khám giả lập.
// Chạy: node scripts/bench-queue.js [soLuotKham]   (dùng file CSDL tạm, không đụng dữ liệu thật)
const os = require('node:os')
const path = require('node:path')
const fs = require('node:fs')
const dbFile = path.join(os.tmpdir(), `cre-hint-bench-${Date.now()}.db`)
process.env.TURSO_DATABASE_URL = `file:${dbFile}`
process.env.NODE_ENV = 'test'
const { db, initDatabase } = require('../database')

const N = Number(process.argv[2]) || 20000
const queueSql = (hint = '') => `SELECT * FROM visits ${hint} WHERE visit_date = ? AND status IN ('waiting','called','in_progress') ORDER BY queue_number`

async function timeIt(label, hint, runs = 50) {
  const sql = queueSql(hint)
  const t0 = process.hrtime.bigint()
  for (let i = 0; i < runs; i++) await db.prepare(sql).all('2026-12-19')
  const ms = Number(process.hrtime.bigint() - t0) / 1e6 / runs
  const plan = await db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all('2026-12-19')
  console.log(`${label}: ${ms.toFixed(2)} ms/truy vấn | plan: ${plan.map((p) => p.detail).join(' ; ')}`)
}

;(async () => {
  await initDatabase()
  await db.client.execute("INSERT INTO users (full_name, email, password, role) VALUES ('BN giả lập', NULL, 'x', 'patient')")
  const stmts = []
  for (let i = 0; i < N; i++) {
    const day = `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`
    stmts.push({ sql: "INSERT INTO visits (patient_id, visit_date, specialty, reason, queue_number, status) VALUES (1, ?, 'Tim mạch', 'mô phỏng', ?, 'waiting')", args: [day, i] })
  }
  await db.client.batch(stmts, 'write')
  console.log(`Đã tạo ${N} lượt khám giả lập.`)
  await timeIt('Có index idx_visits_date_queue', '')
  await timeIt('Ép không dùng index (NOT INDEXED)', 'NOT INDEXED')
  for (const s of ['', '-wal', '-shm']) fs.rmSync(dbFile + s, { force: true })
})()
