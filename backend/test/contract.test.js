// Đối chiếu đặc tả OpenAPI với mã thật: thiếu hoặc thừa endpoint ở một bên thì test trượt.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')

test('TC-API-22 docs/openapi.yaml và server.js có cùng tập endpoint', () => {
  const code = fs.readFileSync(path.join(__dirname, '../server.js'), 'utf8')
  const inCode = [...code.matchAll(/^app\.(get|post|put|patch|delete)\('(\/api[^']*)'/gm)]
    .map(([, method, url]) => `${method} ${url.replace(/:(\w+)/g, '{$1}')}`).sort()

  const spec = fs.readFileSync(path.join(__dirname, '../../docs/openapi.yaml'), 'utf8')
  const inSpec = []
  let url = null
  for (const line of spec.split('\n')) {
    const pathLine = line.match(/^ {2}(\/api[^:]*):/)
    if (pathLine) url = pathLine[1]
    const methodLine = line.match(/^ {4}(get|post|put|patch|delete):/)
    if (url && methodLine) inSpec.push(`${methodLine[1]} ${url}`)
  }
  assert.deepEqual(inCode, inSpec.sort())
  assert.equal(inCode.length, 58)
})

test('TC-API-29 docs/traceability.md: mỗi yêu cầu có kiểm thử tự động, mã kiểm thử và bảng đều tồn tại', () => {
  const read = (file) => fs.readFileSync(path.join(__dirname, file), 'utf8')
  const automated = new Set(fs.readdirSync(__dirname).flatMap((f) => [...read(f).matchAll(/^test\('(TC-(?:API|UNIT)-\d\d)/gm)].map((m) => m[1])))
  const scenarios = new Set([...read('../../scripts/ui-walkthrough.js').matchAll(/TC-0\d/g)].map((m) => m[0]))
  const tables = new Set([...read('../../docs/schema.sql').matchAll(/^CREATE TABLE (\w+)/gm)].map((m) => m[1]))
  const rows = read('../../docs/traceability.md').split('\n').filter((line) => line.startsWith('| FR-')).map((line) => line.split('|').map((c) => c.trim()))
  assert.equal(rows.length, 27)
  for (const [, id, , , , usedTables, tests, status] of rows) {
    const codes = tests.split(', ')
    assert.ok(codes.some((c) => automated.has(c)), `${id} chưa có kiểm thử tự động`)
    for (const c of codes) assert.ok(automated.has(c) || scenarios.has(c), `${id} trỏ tới ${c} không tồn tại`)
    for (const t of usedTables.split(', ')) assert.ok(tables.has(t), `${id} trỏ tới bảng ${t} không tồn tại`)
    assert.match(status, /^(Xong|Một phần|Thay đổi|Chưa)/)
  }
})
