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
process.env.STAFF_INVITE_CODE = 'test-invite'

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
  const reg = await api('POST', '/api/register', { body: { fullName: `${role} ${n}`, email, password: PASS, role, inviteCode: role === 'patient' ? undefined : 'test-invite' } })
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

// Tạo lượt khám và tiếp nhận với bộ sinh hiệu cho trước.
async function checkInWith(p, vitals) {
  const created = await api('POST', '/api/visits', { token: p.token, body: { visitDate: today, specialty: 'Tim mạch', reason: 'Tái khám' } })
  return api('POST', `/api/visits/${created.body.visit.id}/check-in`, { token: reception.token, body: { doctorId: doctor.id, vitals: { ...VITALS, ...vitals } } })
}

test('TC-API-13 cảnh báo cân nặng theo mức tăng, không theo một mốc chung', async () => {
  const heavy = await registerAndLogin('patient', 13)
  // 90 kg nhưng ổn định: trước đây bị báo vì vượt mốc cố định 68,8 kg.
  const first = await checkInWith(heavy, { weight: 90 })
  assert.deepEqual(first.body.vitalAlerts, [])
  const gained = await checkInWith(heavy, { weight: 92.1 })
  assert.deepEqual(gained.body.vitalAlerts.map((a) => a.code), ['WEIGHT_GAIN'])

  const list = await api('GET', '/api/patients', { token: doctor.token })
  assert.equal(list.body.patients.find((p) => p.userId === heavy.id).vitalAlerts[0].code, 'WEIGHT_GAIN')
  const queue = await api('GET', `/api/visits/queue?date=${today}`, { token: doctor.token })
  assert.equal(queue.body.visits.find((v) => v.id === gained.body.visit.id).vital_alerts[0].code, 'WEIGHT_GAIN')
  const mine = await api('GET', `/api/vitals?userId=${heavy.id}`, { token: heavy.token })
  assert.deepEqual(mine.body.vitals.map((v) => v.alerts.length), [1, 0])
  const stats = await api('GET', '/api/stats/doctor', { token: doctor.token })
  assert.equal(stats.body.patients.abnormal, 1)
  const inbox = await api('GET', '/api/notifications', { token: doctor.token })
  assert.equal(inbox.body.notifications[0].title, 'Cảnh báo sinh hiệu khi tiếp nhận')
})

test('TC-API-14 bác sĩ chỉnh ngưỡng theo bệnh nhân; đặt lại về mặc định; vai trò khác bị chặn', async () => {
  const p = await registerAndLogin('patient', 14)
  const url = `/api/patients/${p.id}/alert-thresholds`
  const before = await api('GET', url, { token: doctor.token })
  assert.equal(before.body.thresholds.isCustom, false)
  assert.equal(before.body.thresholds.systolicHigh, 160)

  assert.equal((await api('PUT', url, { token: p.token, body: { systolicHigh: 140 } })).status, 403)
  assert.equal((await api('PUT', url, { token: reception.token, body: { systolicHigh: 140 } })).status, 403)
  assert.equal((await api('PUT', url, { token: doctor.token, body: { systolicHigh: 20 } })).status, 400)
  assert.equal((await api('PUT', '/api/patients/999999/alert-thresholds', { token: doctor.token, body: {} })).status, 404)

  const saved = await api('PUT', url, { token: doctor.token, body: { systolicHigh: 140, baselineWeight: 64 } })
  assert.equal(saved.status, 200)
  assert.equal(saved.body.thresholds.isCustom, true)
  const alerted = await checkInWith(p, { weight: 66, systolic: 145 })
  assert.deepEqual(alerted.body.vitalAlerts.map((a) => a.code), ['WEIGHT_GAIN', 'SYSTOLIC_HIGH'])

  const reset = await api('DELETE', url, { token: doctor.token })
  assert.equal(reset.body.thresholds.isCustom, false)
  const after = await api('GET', `/api/vitals?userId=${p.id}`, { token: p.token })
  assert.deepEqual(after.body.vitals[0].alerts, [])
})

test('TC-API-15 lịch làm việc bác sĩ tải được (hồi quy BUG-06)', async () => {
  const saved = await api('POST', '/api/doctor-schedules', { token: doctor.token, body: { dayOfWeek: 1, startTime: '07:30', endTime: '11:30', maxPatients: 20 } })
  assert.equal(saved.status, 200)
  const off = await api('POST', '/api/schedule-overrides', { token: doctor.token, body: { overrideDate: '2099-01-01', isAvailable: false, reason: 'Nghỉ lễ' } })
  assert.equal(off.status, 200)
  const res = await api('GET', '/api/doctor-schedules', { token: doctor.token })
  assert.equal(res.status, 200)
  assert.equal(res.body.schedules.length, 1)
  assert.equal(res.body.overrides[0].reason, 'Nghỉ lễ')
})

test('TC-API-16 sửa nháp sau công bố: bệnh nhân vẫn thấy bản đã công bố (hồi quy BUG-05)', async () => {
  const draft = await api('PUT', `/api/visits/${visitId}/draft`, { token: doctor.token, body: { resultText: 'Nháp sửa lại, chưa công bố', items: [] } })
  assert.equal(draft.status, 200)
  const see = async () => (await api('GET', '/api/visits/mine', { token: patient.token })).body.visits.find((v) => v.id === visitId)
  let v = await see()
  assert.equal(v.result_text, 'Suy tim NYHA II')
  assert.equal(v.prescription_items.length, 1)
  assert.equal((await api('POST', `/api/visits/${visitId}/publish`, { token: doctor.token })).status, 200)
  v = await see()
  assert.equal(v.result_text, 'Nháp sửa lại, chưa công bố')
})

test('TC-API-17 mọi lỗi có dạng { code, message }', async () => {
  const cases = [
    [await api('GET', '/api/me'), 401, 'UNAUTHENTICATED'],
    [await api('GET', '/api/patients', { token: patient.token }), 403, 'FORBIDDEN'],
    [await api('GET', '/api/khong-ton-tai', { token: doctor.token }), 404, 'NOT_FOUND'],
    [await api('POST', '/api/register', { body: {} }), 400, 'BAD_REQUEST'],
    [await api('POST', `/api/visits/${visitId}/check-in`, { token: reception.token, body: {} }), 409, 'CONFLICT'],
  ]
  for (const [res, status, code] of cases) {
    assert.equal(res.status, status)
    assert.equal(res.body.code, code)
    assert.equal(typeof res.body.message, 'string')
  }
  const badJson = await fetch(`${base}/api/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{sai' })
  assert.equal(badJson.status, 400)
  assert.equal((await badJson.json()).code, 'BAD_REQUEST')
})

test('TC-API-18 health check báo phiên bản, CSDL và số liệu yêu cầu', async () => {
  const { body } = await api('GET', '/api/health')
  assert.equal(body.status, 'ok')
  assert.equal(body.version, require('../package.json').version)
  assert.equal(body.database.ok, true)
  assert.ok(body.requests.total > 0 && body.requests.p95Ms >= body.requests.p50Ms)
  assert.equal(body.requests.errors5xx, 0)
})

test('TC-API-19 đăng nhập sai 10 lần thì bị chặn tạm thời, tài khoản khác không bị ảnh hưởng', async () => {
  const body = { identifier: patient2.patientCode, password: 'wrong' }
  for (let i = 0; i < 10; i++) assert.equal((await api('POST', '/api/login', { body })).status, 401)
  const blocked = await api('POST', '/api/login', { body: { identifier: patient2.patientCode, password: PASS } })
  assert.equal(blocked.status, 429)
  assert.equal(blocked.body.code, 'TOO_MANY_REQUESTS')
  assert.equal((await api('POST', '/api/login', { body: { identifier: patient.patientCode, password: PASS } })).status, 200)
})

test('TC-API-20 phân quyền: mỗi API nội bộ từ chối yêu cầu không token và sai vai trò', async () => {
  const matrix = {
    doctor: ['GET /api/patients', 'GET /api/stats/doctor', 'GET /api/doctor-schedules', 'GET /api/appointments', 'GET /api/templates', 'GET /api/icd10',
      `GET /api/patients/${patient.id}/export`, `GET /api/patients/${patient.id}/medications`, `GET /api/patients/${patient.id}/alert-thresholds`,
      `GET /api/visits/${visitId}/clinical-support`, `GET /api/visits/${visitId}/lab-orders`, `POST /api/visits/${visitId}/call`, `POST /api/visits/${visitId}/start`,
      `PUT /api/visits/${visitId}/draft`, `POST /api/visits/${visitId}/publish`, `POST /api/visits/${visitId}/sign`, `POST /api/visits/${visitId}/ai-support`],
    receptionist: ['POST /api/visits/reception', `POST /api/visits/${visitId}/check-in`],
    patient: ['GET /api/visits/mine', 'GET /api/medications/mine', 'POST /api/visits'],
  }
  const tokens = { doctor: doctor.token, receptionist: reception.token, patient: patient.token }
  for (const [allowed, routes] of Object.entries(matrix)) {
    for (const route of routes) {
      const [method, url] = route.split(' ')
      const body = method === 'GET' ? undefined : {}
      assert.equal((await api(method, url, { body })).status, 401, `${route} không token`)
      for (const role of Object.keys(tokens).filter((r) => r !== allowed)) {
        assert.equal((await api(method, url, { token: tokens[role], body })).status, 403, `${route} với vai trò ${role}`)
      }
    }
  }
})

test('TC-API-21 tự đăng ký vai trò bác sĩ/nhân viên y tế bị chặn khi thiếu hoặc sai mã mời', async () => {
  for (const role of ['doctor', 'receptionist']) {
    for (const inviteCode of [undefined, 'sai-ma']) {
      const res = await api('POST', '/api/register', { body: { fullName: 'Kẻ mạo danh', email: `fake-${role}@test.local`, password: PASS, role, inviteCode } })
      assert.equal(res.status, 403)
      assert.equal(res.body.code, 'FORBIDDEN')
    }
  }
  assert.equal((await api('POST', '/api/login', { body: { identifier: 'fake-doctor@test.local', password: PASS } })).status, 401)
})

test('TC-API-23 vòng đời lượt khám và thông báo: gọi, bắt đầu, vắng mặt', async () => {
  const last = async (n) => (await api('GET', '/api/notifications', { token: patient.token })).body.notifications.slice(0, n)
  const created = await api('POST', '/api/visits/reception', { token: reception.token, body: { patientIdentifier: patient.patientCode, visitDate: today, specialty: 'Tim mạch', reason: 'Tái khám' } })
  assert.equal(created.status, 201)
  const id = created.body.visit.id
  assert.equal((await api('POST', `/api/visits/${id}/check-in`, { token: reception.token, body: { doctorId: doctor.id, room: 'Phòng 01', vitals: VITALS } })).body.visit.status, 'waiting')

  const mine = (await api('GET', '/api/visits/mine', { token: patient.token })).body.visits.find((v) => v.id === id)
  assert.ok(mine.queue_number > 0 && mine.peopleAhead >= 0, 'bệnh nhân thấy số thứ tự và số người phía trước')

  const called = await api('POST', `/api/visits/${id}/call`, { token: doctor.token })
  assert.equal(called.body.visit.status, 'called')
  const [notice] = await last(1)
  assert.equal(notice.title, 'Đến lượt khám')
  assert.equal((await api('POST', `/api/visits/${id}/start`, { token: doctor.token })).body.visit.status, 'in_progress')
  assert.equal((await api('POST', `/api/visits/${id}/absent`, { token: doctor.token })).body.visit.status, 'absent')
  assert.equal((await last(1))[0].title, 'Lượt khám đã được cập nhật')

  // Người khác không đánh dấu đã đọc thay được.
  await api('POST', `/api/notifications/${notice.id}/read`, { token: patient2.token })
  assert.equal((await last(30)).find((n) => n.id === notice.id).read_at, null)
  await api('POST', `/api/notifications/${notice.id}/read`, { token: patient.token })
  assert.ok((await last(30)).find((n) => n.id === notice.id).read_at)
  assert.equal((await api('POST', '/api/visits/999999/call', { token: doctor.token })).status, 404)
})

test('TC-API-24 khôi phục phiên bản: đúng nội dung, đơn thuốc, ngày tái khám; tạo phiên bản mới', async () => {
  const id = (await api('POST', '/api/visits/reception', { token: reception.token, body: { patientIdentifier: patient2.patientCode, visitDate: today, specialty: 'Tim mạch', reason: 'Khám' } })).body.visit.id
  const draft = (resultText, dose, followUpAt) => api('PUT', `/api/visits/${id}/draft`, { token: doctor.token, body: { resultText, followUpAt, items: [{ drugName: 'Bisoprolol', dose, slots: ['morning'] }] } })
  await draft('Bản 1', '2.5 mg', '2027-02-01')
  await draft('Bản 2', '5 mg', '2027-03-01')
  const versions = async () => (await api('GET', `/api/visits/${id}/clinical-support`, { token: doctor.token })).body.versions
  const first = (await versions()).find((v) => v.version_no === 1)

  const restored = await api('POST', `/api/visits/${id}/restore-version`, { token: doctor.token, body: { versionId: first.id } })
  assert.equal(restored.status, 200)
  assert.equal(restored.body.visit.result_text, 'Bản 1')
  assert.equal(restored.body.visit.follow_up_at, '2027-02-01')
  const after = await versions()
  assert.equal(after.length, 3)
  const latest = after.find((v) => v.version_no === 3)
  assert.equal(JSON.parse(latest.prescription_items_json)[0].dose, '2.5 mg')
  assert.equal((await api('POST', `/api/visits/${id}/restore-version`, { token: doctor.token, body: { versionId: 999999 } })).status, 404)
})

test('TC-API-25 mẫu kết quả: tạo, sửa, đếm lượt dùng, xoá; xuất bệnh án', async () => {
  const as = { token: doctor.token }
  assert.equal((await api('POST', '/api/templates', { ...as, body: { name: '' } })).status, 400)
  const { template } = (await api('POST', '/api/templates', { ...as, body: { name: 'Mẫu thử', resultText: 'Ổn định' } })).body
  assert.equal((await api('PUT', `/api/templates/${template.id}`, { ...as, body: { name: 'Mẫu thử 2', resultText: 'Ổn định' } })).body.template.name, 'Mẫu thử 2')
  assert.equal((await api('POST', `/api/templates/${template.id}/use`, as)).body.template.usage_count, 1)
  assert.equal((await api('DELETE', `/api/templates/${template.id}`, as)).status, 200)
  assert.ok(!(await api('GET', '/api/templates', as)).body.templates.some((t) => t.id === template.id))

  assert.equal((await api('GET', `/api/patients/${patient.id}/export`, as)).status, 200)
  assert.equal((await api('GET', '/api/patients/999999/export', as)).status, 404)
})

test('TC-API-26 phân trang danh sách bệnh nhân: limit, offset, total; giá trị sai trả 400', async () => {
  const all = (await api('GET', '/api/patients', { token: doctor.token })).body
  assert.equal(all.total, all.patients.length)
  assert.ok(all.total >= 2)
  const second = (await api('GET', '/api/patients?limit=1&offset=1', { token: doctor.token })).body
  assert.deepEqual(second.patients.map((p) => p.userId), [all.patients[1].userId])
  assert.equal(second.total, all.total)
  for (const query of ['limit=0', 'limit=201', 'limit=abc', 'offset=-1']) {
    assert.equal((await api('GET', `/api/patients?${query}`, { token: doctor.token })).status, 400, query)
  }
})

test('TC-API-27 mỗi yêu cầu có mã X-Request-Id; log JSON không chứa query và token', async () => {
  const res = await fetch(`${base}/api/me`, { headers: { 'X-Request-Id': 'trace-thu-0001' } })
  assert.equal(res.headers.get('x-request-id'), 'trace-thu-0001')
  assert.match((await fetch(`${base}/api/health`, { headers: { 'X-Request-Id': 'sai ma' } })).headers.get('x-request-id'), /^[0-9a-f-]{36}$/)

  const lines = []
  const { EventEmitter } = require('node:events')
  const fakeRes = Object.assign(new EventEmitter(), { statusCode: 403, set() {} })
  const fakeReq = { method: 'GET', originalUrl: '/api/vitals?userId=5', get: () => undefined, headers: { authorization: 'Bearer bi-mat' }, user: { id: 7, role: 'patient' } }
  require('../http').requestLog((line) => lines.push(line))(fakeReq, fakeRes, () => {})
  fakeRes.emit('finish')
  const entry = JSON.parse(lines[0])
  assert.deepEqual([entry.level, entry.path, entry.status, entry.userId, entry.role], ['warn', '/api/vitals', 403, 7, 'patient'])
  assert.doesNotMatch(lines[0], /userId=5|bi-mat/)
})
