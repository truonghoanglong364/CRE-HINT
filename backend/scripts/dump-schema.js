// Sinh lại docs/schema.sql từ lược đồ thật do initDatabase() tạo trên CSDL trống.
// Dùng: node scripts/dump-schema.js > ../docs/schema.sql
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const file = path.join(os.tmpdir(), `cre-hint-schema-${process.pid}.db`)
process.env.TURSO_DATABASE_URL = `file:${file}`
process.env.NODE_ENV = 'test'
const { db, initDatabase } = require('../database')

initDatabase().then(async () => {
  const rows = await db.prepare("SELECT type, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' ORDER BY type DESC, rowid").all()
  const tables = rows.filter((r) => r.type === 'table').length
  console.log(`-- Lược đồ CSDL CRE-HINT (${tables} bảng), sinh từ backend/database.js bằng backend/scripts/dump-schema.js.\n`)
  console.log(rows.map((r) => `${r.sql.replace(/\n {2,6}(?=\S)/g, '\n  ').replace(/\n\s*\)$/, '\n)')};`).join('\n\n'))
  fs.rmSync(file, { force: true })
})
