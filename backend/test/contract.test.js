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
