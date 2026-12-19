// Kiểm thử API tích hợp: chạy server thật trên CSDL SQLite tạm (file riêng cho mỗi lần chạy).
const { test, before, after } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const dbFile = path.join(os.tmpdir(), `cre-hint-test-${process.pid}-${Date.now()}.db`)
process.env.TURSO_DATABASE_URL = `file:${dbFile}`
process.env.JWT_SECRET = 'test-only-secret'
process.env.NODE_ENV = 'test'

const { start } = require('../server')

let server
let base
const PASS = 'test-pass-1'
const today = new Date().toISOString().slice(0, 10)
const VITALS = { weight: 66, systolic: 128, diastolic: 80, heartRate: 78, spo2: 97, dyspnea: false, edema: false, chestPain: false }

async function api(method, url, { token, body } = {}) {
  const headers = { 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(base + url, { method, headers, body: body ? JSON.stringify(body) : undefined })
  const json = await res.json().catch(() => null)
  return { status: res.status, body: json }
}

async function registerAndLogin(role, n) {
  const email = role === 'patient' ? undefined : `${role}${n}@test.local`
  const reg = await api('POST', '/api/register', { body: { fullName: `${role} ${n}`, email, password: PASS, role } })
  assert.equal(reg.status, 201)
  const identifier = role === 'patient' ? reg.body.user.patientCode : email
  const login = await api('POST', '/api/login', { body: { identifier, password: PASS } })
  assert.equal(login.status, 200)
  return { ...login.body.user, token: login.body.token }
}

let patient, patient2, doctor, reception

before(async () => {
  server = await start({ port: 0 })
  base = `http://127.0.0.1:${server.address().port}`
  patient = await registerAndLogin('patient', 1)
  patient2 = await registerAndLogin('patient', 2)
  doctor = await registerAndLogin('doctor', 1)
  reception = await registerAndLogin('receptionist', 1)
})

after(() => {
  server?.close()
  for (const suffix of ['', '-wal', '-shm']) {
    // Trên Windows libsql có thể còn giữ file lúc này (EPERM); file tạm nằm trong thư mục temp nên bỏ qua.
    try { fs.rmSync(dbFile + suffix, { force: true }) } catch { /* ignore */ }
  }
})

test('TC-API-01 health check trả 200', async () => {
  const res = await api('GET', '/api/health')
  assert.equal(res.status, 200)
})

test('TC-API-02 đăng nhập bằng mã bệnh nhân; sai mật khẩu trả 401', async () => {
  assert.match(patient.patientCode, /^BN\d{4}$/)
  const bad = await api('POST', '/api/login', { body: { identifier: patient.patientCode, password: 'wrong' } })
  assert.equal(bad.status, 401)
  const missing = await api('POST', '/api/login', { body: { identifier: '' } })
  assert.equal(missing.status, 400)
})

test('TC-API-03 /api/me trả thông tin người dùng (hồi quy lỗi 500 cũ)', async () => {
  const res = await api('GET', '/api/me', { token: patient.token })
  assert.equal(res.status, 200)
  assert.equal(res.body.user.fullName, 'patient 1')
  assert.equal(res.body.user.patientCode, patient.patientCode)
  const noToken = await api('GET', '/api/me')
  assert.equal(noToken.status, 401)
})

test('TC-API-04 sửa hồ sơ bệnh nhân cần đăng nhập và đúng chủ hồ sơ', async () => {
  const body = { dateOfBirth: '1960-01-01', gender: 'Nam', phone: '0000000000', address: 'Địa chỉ mẫu' }
  const anon = await api('PUT', `/api/patients/${patient.id}/profile`, { body })
  assert.equal(anon.status, 401)
  const other = await api('PUT', `/api/patients/${patient.id}/profile`, { token: patient2.token, body })
  assert.equal(other.status, 403)
  const own = await api('PUT', `/api/patients/${patient.id}/profile`, { token: patient.token, body })
  assert.equal(own.status, 200)
})

test('TC-API-05 phân quyền: bệnh nhân không xem được danh sách bệnh nhân hay chỉ số người khác', async () => {
  const list = await api('GET', '/api/patients', { token: patient.token })
  assert.equal(list.status, 403)
  const vitals = await api('GET', `/api/vitals?userId=${patient2.id}`, { token: patient.token })
  assert.equal(vitals.status, 403)
  const asDoctor = await api('GET', '/api/patients', { token: doctor.token })
  assert.equal(asDoctor.status, 200)
})

let visitId
test('TC-API-06 tiếp nhận: kiểm tra sinh hiệu, cấp số, chặn tiếp nhận hai lần', async () => {
  const created = await api('POST', '/api/visits', { token: patient.token, body: { visitDate: today, specialty: 'Tim mạch', reason: 'Khó thở khi gắng sức' } })
  assert.equal(created.status, 201)
  visitId = created.body.visit.id

  const invalid = await api('POST', `/api/visits/${visitId}/check-in`, { token: reception.token, body: { doctorId: doctor.id, vitals: { ...VITALS, spo2: 150 } } })
  assert.equal(invalid.status, 400)

  const ok = await api('POST', `/api/visits/${visitId}/check-in`, { token: reception.token, body: { doctorId: doctor.id, vitals: VITALS } })
  assert.equal(ok.status, 200)
  assert.equal(ok.body.visit.status, 'waiting')
  assert.equal(ok.body.visit.queue_number, 1)

  const again = await api('POST', `/api/visits/${visitId}/check-in`, { token: reception.token, body: { doctorId: doctor.id, vitals: VITALS } })
  assert.equal(again.status, 409)
})

test('TC-API-07 hai quầy tiếp nhận cùng lúc không cấp trùng số thứ tự', async () => {
  const ids = []
  for (const p of [patient, patient2]) {
    const v = await api('POST', '/api/visits', { token: p.token, body: { visitDate: today, specialty: 'Tim mạch', reason: 'Tái khám' } })
    ids.push(v.body.visit.id)
  }
  const results = await Promise.all(ids.map((id) =>
    api('POST', `/api/visits/${id}/check-in`, { token: reception.token, body: { doctorId: doctor.id, vitals: VITALS } })))
  const numbers = results.map((r) => r.body.visit.queue_number)
  assert.equal(new Set(numbers).size, 2, `số thứ tự bị trùng: ${numbers}`)
})

test('TC-API-08 Privacy Gate: bệnh nhân không thấy bản nháp, chỉ thấy sau khi công bố', async () => {
  const draft = await api('PUT', `/api/visits/${visitId}/draft`, {
    token: doctor.token,
    body: { examNotes: 'Nháp nội bộ', resultText: 'Suy tim NYHA II', items: [{ drugName: 'Bisoprolol', dose: '2.5 mg', slots: ['morning'] }] },
  })
  assert.equal(draft.status, 200)

  let mine = await api('GET', '/api/visits/mine', { token: patient.token })
  let v = mine.body.visits.find((x) => x.id === visitId)
  assert.equal(v.result_text, null)
  assert.deepEqual(v.prescription_items, [])

  const pub = await api('POST', `/api/visits/${visitId}/publish`, { token: doctor.token })
  assert.equal(pub.status, 200)
  assert.equal(pub.body.syncedMedications, 1)

  mine = await api('GET', '/api/visits/mine', { token: patient.token })
  v = mine.body.visits.find((x) => x.id === visitId)
  assert.equal(v.result_text, 'Suy tim NYHA II')
  assert.equal(v.prescription_items.length, 1)

  const support = await api('GET', `/api/visits/${visitId}/clinical-support`, { token: doctor.token })
  assert.ok(support.body.versions.length >= 2, 'mỗi lần lưu nháp/công bố phải sinh một phiên bản')
})

test('TC-API-09 AI-CDSS: bác sĩ từ chối gợi ý phải ghi lý do', async () => {
  assert.equal((await api('POST', `/api/visits/${visitId}/ai-support`, { token: doctor.token })).status, 400)
  assert.equal((await api('POST', `/api/visits/${visitId}/mock-hospital-data`, { token: doctor.token, body: {} })).status, 201)
  const ai = await api('POST', `/api/visits/${visitId}/ai-support`, { token: doctor.token })
  assert.equal(ai.status, 201)
  assert.equal(ai.body.simulated, true)
  const noReason = await api('PUT', `/api/visits/${visitId}/ai-review/diagnosis`, { token: doctor.token, body: { decision: 'rejected', text: 'Khác' } })
  assert.equal(noReason.status, 400)
  const all = await api('POST', `/api/visits/${visitId}/ai-review/accept-all`, { token: doctor.token })
  assert.equal(all.body.aiSupport.review_status, 'accepted')
})

test('TC-API-10 bệnh nhân ghi nhận liều thuốc của mình; không ghi được thuốc người khác', async () => {
  const report = await api('GET', '/api/medications/mine', { token: patient.token })
  assert.equal(report.status, 200)
  const med = report.body.medications[0]
  assert.equal(med.drugName, 'Bisoprolol')
  const other = await api('POST', `/api/medications/${med.id}/doses`, { token: patient2.token, body: { slot: 'morning', status: 'taken' } })
  assert.equal(other.status, 404)
  const skipNoReason = await api('POST', `/api/medications/${med.id}/doses`, { token: patient.token, body: { slot: 'morning', status: 'skipped' } })
  assert.equal(skipNoReason.status, 400)
  const taken = await api('POST', `/api/medications/${med.id}/doses`, { token: patient.token, body: { slot: 'morning', status: 'taken' } })
  assert.equal(taken.status, 200)
  assert.equal(taken.body.summary.taken, 1)
})

test('TC-API-11 giao dịch công bố: lỗi giữa chừng thì không ghi gì (rollback)', async () => {
  const { db } = require('../database')
  const before = (await db.prepare('SELECT COUNT(*) AS n FROM visit_versions').get()).n
  await assert.rejects(db.transaction(async (tx) => {
    await tx.prepare("INSERT INTO visit_versions (visit_id, version_no, result_status) VALUES (?, 99, 'draft')").run(visitId)
    throw new Error('lỗi giả lập sau khi đã ghi')
  }))
  const afterCount = (await db.prepare('SELECT COUNT(*) AS n FROM visit_versions').get()).n
  assert.equal(afterCount, before)
})

test('TC-API-12 lượt khám ngày khác đã tiếp nhận: hàng đợi bác sĩ báo ngày còn bệnh nhân chờ', async () => {
  const otherDay = '2099-01-15'
  const created = await api('POST', '/api/visits', { token: patient2.token, body: { visitDate: otherDay, specialty: 'Tim mạch', reason: 'Hẹn khám ngày khác' } })
  assert.equal(created.status, 201)
  const checkIn = await api('POST', `/api/visits/${created.body.visit.id}/check-in`, { token: reception.token, body: { doctorId: doctor.id, vitals: VITALS } })
  assert.equal(checkIn.status, 200)

  const todayQueue = await api('GET', `/api/visits/queue?date=${today}`, { token: doctor.token })
  assert.equal(todayQueue.status, 200)
  assert.ok(!todayQueue.body.visits.some((v) => v.id === created.body.visit.id))
  assert.deepEqual(todayQueue.body.otherDates.find((d) => d.date === otherDay), { date: otherDay, count: 1 })

  const thatDay = await api('GET', `/api/visits/queue?date=${otherDay}`, { token: doctor.token })
  assert.ok(thatDay.body.visits.some((v) => v.id === created.body.visit.id))
  assert.ok(!thatDay.body.otherDates.some((d) => d.date === otherDay))
})
