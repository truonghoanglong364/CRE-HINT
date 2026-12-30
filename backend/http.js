const crypto = require('node:crypto')

// Phần dùng chung của tầng HTTP: định dạng lỗi thống nhất, log có mã yêu cầu, phân trang, số liệu vận hành, giới hạn đăng nhập sai.

const ERROR_CODES = {
  400: 'BAD_REQUEST', 401: 'UNAUTHENTICATED', 403: 'FORBIDDEN', 404: 'NOT_FOUND', 409: 'CONFLICT',
  413: 'PAYLOAD_TOO_LARGE', 429: 'TOO_MANY_REQUESTS', 503: 'SERVICE_UNAVAILABLE',
}

// Mọi lỗi (HTTP >= 400) có cùng dạng { code, message }; code để máy đọc, message để hiển thị.
function errorFormat(req, res, next) {
  const json = res.json.bind(res)
  res.json = (body) => {
    if (res.statusCode >= 400 && body && !body.code) {
      return json({ code: ERROR_CODES[res.statusCode] || (res.statusCode >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST'), ...body })
    }
    return json(body)
  }
  next()
}

// Mỗi yêu cầu API có một mã (header X-Request-Id) và một dòng log JSON. Không ghi query, body, token hay tên người dùng.
function requestLog(write = (line) => console.log(line)) {
  return (req, res, next) => {
    const given = req.get('X-Request-Id')
    req.id = /^[\w-]{8,64}$/.test(given || '') ? given : crypto.randomUUID()
    res.set('X-Request-Id', req.id)
    const path = req.originalUrl.split('?')[0]
    const t0 = performance.now()
    res.on('finish', () => {
      const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info'
      write(JSON.stringify({ time: new Date().toISOString(), level, requestId: req.id, method: req.method, path, status: res.statusCode, ms: Math.round((performance.now() - t0) * 10) / 10, userId: req.user?.id, role: req.user?.role }))
    })
    next()
  }
}

// ?limit=1..200&offset=0..: không truyền limit thì trả toàn bộ, để không đổi hành vi của giao diện hiện có.
function pagination(query) {
  if (query.limit === undefined && query.offset === undefined) return { limit: -1, offset: 0 }
  const limit = Number(query.limit ?? 50)
  const offset = Number(query.offset ?? 0)
  if (!Number.isInteger(limit) || limit < 1 || limit > 200 || !Number.isInteger(offset) || offset < 0) return null
  return { limit, offset }
}

function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error.type === 'entity.parse.failed') return res.status(400).json({ message: 'Dữ liệu JSON không hợp lệ!' })
  if (error.type === 'entity.too.large') return res.status(413).json({ message: 'Dữ liệu gửi lên quá lớn!' })
  console.error(`[${req.id}]`, error)
  res.status(500).json({ message: 'Có lỗi xảy ra ở server!' })
}

const percentile = (sorted, p) => sorted.length ? Math.round(sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)] * 10) / 10 : null

// Đếm yêu cầu API và giữ thời gian xử lý của 1.000 yêu cầu gần nhất trong bộ nhớ (mất khi khởi động lại).
function createMetrics(windowSize = 1000) {
  const startedAt = new Date()
  const durations = []
  let total = 0
  let errors5xx = 0
  return {
    middleware(req, res, next) {
      const t0 = performance.now()
      res.on('finish', () => {
        total += 1
        if (res.statusCode >= 500) errors5xx += 1
        durations.push(performance.now() - t0)
        if (durations.length > windowSize) durations.shift()
      })
      next()
    },
    snapshot() {
      const sorted = [...durations].sort((a, b) => a - b)
      return {
        since: startedAt.toISOString(), total, errors5xx, sampleSize: sorted.length,
        p50Ms: percentile(sorted, 50), p95Ms: percentile(sorted, 95),
      }
    },
  }
}

// Chặn dò mật khẩu: quá `max` lần sai trong `windowMs` cho cùng một địa chỉ + tài khoản thì trả 429.
function createLoginLimiter({ max = 10, windowMs = 15 * 60 * 1000 } = {}) {
  const failures = new Map()
  const active = (key) => {
    const entry = failures.get(key)
    if (entry && entry.resetAt <= Date.now()) failures.delete(key)
    return failures.get(key)
  }
  return {
    key: (req, identifier) => `${req.ip}|${String(identifier).trim().toLowerCase()}`,
    isBlocked: (key) => (active(key)?.count || 0) >= max,
    fail(key) {
      if (failures.size > 5000) for (const k of [...failures.keys()]) active(k)
      const entry = active(key) || { count: 0, resetAt: Date.now() + windowMs }
      entry.count += 1
      failures.set(key, entry)
    },
    succeed: (key) => failures.delete(key),
  }
}

module.exports = { errorFormat, errorHandler, requestLog, pagination, createMetrics, createLoginLimiter }
