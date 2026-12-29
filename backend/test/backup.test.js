// Sao lưu CSDL đã seed rồi khôi phục vào một CSDL trống, chạy bằng tiến trình riêng như khi dùng thật.
const { test, after } = require('node:test')
const assert = require('node:assert/strict')
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cre-hint-backup-'))
after(() => { try { fs.rmSync(dir, { recursive: true, force: true }) } catch { /* Windows có thể còn giữ file */ } })

const run = (dbName, ...args) => spawnSync(process.execPath, args, {
  cwd: path.join(__dirname, '..'), encoding: 'utf8',
  env: { ...process.env, TURSO_DATABASE_URL: `file:${path.join(dir, dbName)}`, TURSO_AUTH_TOKEN: '', SEED_PASSWORD: 'test-pass-1' },
})

test('TC-API-28 sao lưu rồi khôi phục vào CSDL trống: dữ liệu giống hệt, không ghi đè khi thiếu --force', () => {
  const first = path.join(dir, 'first.json')
  const second = path.join(dir, 'second.json')
  assert.equal(run('source.db', 'seed.js').status, 0)
  assert.equal(run('source.db', 'scripts/backup.js', 'backup', first).status, 0)

  const restored = run('target.db', 'scripts/backup.js', 'restore', first)
  assert.equal(restored.status, 0, restored.stderr)
  assert.equal(run('target.db', 'scripts/backup.js', 'backup', second).status, 0)
  const tables = (file) => JSON.parse(fs.readFileSync(file, 'utf8')).tables
  assert.ok(tables(first).users.length > 0 && tables(first).visits.length > 0)
  assert.deepEqual(tables(second), tables(first))

  const refused = run('target.db', 'scripts/backup.js', 'restore', first)
  assert.equal(refused.status, 1)
  assert.match(refused.stderr, /--force/)
})
