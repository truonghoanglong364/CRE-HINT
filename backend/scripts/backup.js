// Sao lưu và khôi phục toàn bộ CSDL (SQLite cục bộ hoặc Turso, theo TURSO_DATABASE_URL).
//   npm run backup                      → backups/cre-hint-<thời điểm>.json
//   npm run restore -- <tệp> [--force]  → chỉ ghi vào CSDL trống; --force cho phép ghi đè
// Tệp sao lưu chứa mật khẩu đã băm và dữ liệu khám: không đưa lên git (đã có trong .gitignore).
const fs = require('node:fs')
const path = require('node:path')
const { db, initDatabase } = require('../database')

async function tableNames() {
  const rows = await db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE 'libsql_%' ORDER BY rowid").all()
  return rows.map((r) => r.name)
}

async function backup(file) {
  const tables = {}
  for (const name of await tableNames()) tables[name] = (await db.prepare(`SELECT * FROM "${name}"`).all()).map((row) => ({ ...row }))
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, JSON.stringify({ createdAt: new Date().toISOString(), tables }), { mode: 0o600 })
  return Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.length]))
}

async function restore(file, { force = false } = {}) {
  const { tables } = JSON.parse(fs.readFileSync(file, 'utf8'))
  await initDatabase()
  const known = await tableNames()
  const unknown = Object.keys(tables).filter((name) => !known.includes(name))
  if (unknown.length) throw new Error(`Bản sao lưu có bảng không thuộc lược đồ hiện tại: ${unknown.join(', ')}`)
  const { count } = await db.prepare('SELECT COUNT(*) AS count FROM users').get()
  if (count > 0 && !force) throw new Error(`CSDL đích đang có ${count} tài khoản. Thêm --force nếu muốn ghi đè.`)
  const statements = known.map((name) => `DELETE FROM "${name}"`)
  for (const [name, rows] of Object.entries(tables)) {
    for (const row of rows) {
      const columns = Object.keys(row)
      statements.push({ sql: `INSERT INTO "${name}" (${columns.map((c) => `"${c}"`).join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`, args: Object.values(row) })
    }
  }
  await db.client.migrate(statements) // một giao dịch, tạm tắt khoá ngoại trong lúc nạp
  const broken = await db.prepare('PRAGMA foreign_key_check').all()
  if (broken.length) throw new Error(`Có ${broken.length} dòng sai khoá ngoại sau khi khôi phục.`)
  return Object.fromEntries(Object.entries(tables).map(([name, rows]) => [name, rows.length]))
}

if (require.main === module) {
  const [command, ...rest] = process.argv.slice(2)
  const force = rest.includes('--force')
  const file = rest.find((arg) => !arg.startsWith('--'))
  const t0 = performance.now()
  const run = command === 'backup'
    ? backup(file || path.join('backups', `cre-hint-${new Date().toISOString().replace(/[:.]/g, '-')}.json`))
    : command === 'restore' && file ? restore(file, { force }) : Promise.reject(new Error('Dùng: backup.js backup [tệp] | restore <tệp> [--force]'))
  run.then((counts) => console.log(`${command} xong trong ${Math.round(performance.now() - t0)} ms:`, counts))
    .catch((error) => { console.error(error.message); process.exitCode = 1 })
}

module.exports = { backup, restore }
