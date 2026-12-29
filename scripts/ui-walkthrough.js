// Đi hết luồng chính trên trình duyệt thật (TC-01…TC-08), kiểm tra kết quả và chụp ảnh giao diện.
// Cần server đang chạy với dữ liệu vừa seed, và gói playwright (không nằm trong phụ thuộc của dự án).
// Dùng: SEED_PASSWORD=... node scripts/ui-walkthrough.js <thư mục ảnh> [http://localhost:3000]
const assert = require('node:assert/strict')
const path = require('node:path')
const { chromium } = require('playwright')

const [outDir, base = 'http://localhost:3000'] = process.argv.slice(2)
const PASSWORD = process.env.SEED_PASSWORD
const NEW_PATIENT = 'BN0009'

async function main() {
  const browser = await chromium.launch()
  const pages = {}
  const errors = []

  const login = async (role, identifier) => {
    const context = await browser.newContext({ viewport: { width: 1360, height: 860 }, deviceScaleFactor: 2, locale: 'vi-VN', timezoneId: 'Asia/Ho_Chi_Minh' })
    context.setDefaultTimeout(6000)
    const page = await context.newPage()
    page.on('dialog', (d) => { errors.push(`${role}: hộp thoại "${d.message()}"`); d.dismiss() })
    page.on('pageerror', (e) => errors.push(`${role}: ${e.message}`))
    page.on('response', (r) => r.status() >= 500 && errors.push(`${role}: ${r.status()} ${r.url()}`))
    await page.goto(base)
    if (role === 'patient') await shot(page, '01-dang-nhap', { full: false })
    await page.getByPlaceholder(/Nhập email hoặc mã/).fill(identifier)
    await page.getByPlaceholder('Nhập mật khẩu').fill(PASSWORD)
    await page.getByRole('button', { name: 'Đăng nhập hệ thống' }).click()
    await page.locator('.dashboard-header').waitFor()
    await page.waitForLoadState('networkidle')
    pages[role] = page
    return page
  }
  const shot = async (page, name, { full = true } = {}) => {
    await page.waitForLoadState('networkidle')
    await page.waitForTimeout(350)
    await page.screenshot({ path: path.join(outDir, `${name}.png`), fullPage: full })
  }
  const pass = (id, text) => console.log(`✔ ${id} ${text}`)

  // TC-01
  const patient = await login('patient', NEW_PATIENT)
  const reception = await login('reception', 'reception@demo.vn')
  const doctor = await login('doctor', 'doctor@demo.vn')
  const forbidden = await patient.evaluate(async () => {
    const { token } = JSON.parse(localStorage.getItem('cre_hint_session'))
    return (await fetch('/api/visits/queue', { headers: { Authorization: `Bearer ${token}` } })).status
  })
  assert.equal(forbidden, 403)
  await shot(doctor, '02-bac-si-tong-quan')
  pass('TC-01', 'ba vai trò vào đúng màn hình; bệnh nhân gọi hàng đợi bác sĩ nhận 403')

  // TC-02
  await patient.getByRole('button', { name: 'Đăng ký lượt khám' }).or(patient.getByRole('button', { name: /Đăng ký khám/ })).first().click()
  await patient.locator('[name=reason]').fill('Mệt khi leo cầu thang, muốn kiểm tra tim')
  await shot(patient, '03-dang-ky-kham')
  await patient.locator('button[type=submit]').click()
  await patient.getByText('Mệt khi leo cầu thang').first().waitFor()
  await reception.getByRole('button', { name: 'Làm mới danh sách' }).click()
  const row = reception.locator('.reception-row', { hasText: NEW_PATIENT })
  await shot(reception, '04-tiep-don')
  await row.getByRole('button', { name: /Nhập sinh hiệu/ }).click()
  const vitals = { weight: 58.4, spo2: 95, systolic: 138, diastolic: 84, heartRate: 88 }
  for (const [name, value] of Object.entries(vitals)) await reception.locator(`[name=${name}]`).fill(String(value))
  await reception.locator('[name=dyspnea]').check()
  await reception.locator('form.result-form select').selectOption({ index: 1 })
  await reception.setViewportSize({ width: 1360, height: 1180 })
  await shot(reception, '05-nhap-sinh-hieu', { full: false })
  await reception.setViewportSize({ width: 1360, height: 860 })
  await reception.getByRole('button', { name: /Cấp số/ }).click()
  await row.locator('.queue-number').waitFor()
  const queueNumber = (await row.locator('.queue-number').innerText()).trim()
  pass('TC-02', `tiếp nhận ${NEW_PATIENT}, cấp số ${queueNumber}`)

  // TC-03
  await doctor.getByRole('button', { name: 'Hàng đợi tiếp nhận' }).click()
  const queueRow = doctor.locator('.queue-row', { hasText: NEW_PATIENT })
  await queueRow.waitFor()
  await shot(doctor, '06-hang-doi')
  await queueRow.getByRole('button', { name: 'Gọi loa vào khám' }).click()
  await queueRow.getByRole('button', { name: 'Bắt đầu khám' }).click()
  await queueRow.getByRole('button', { name: 'AI-CDSS' }).click()
  pass('TC-03', 'waiting → called → in_progress')

  // TC-04
  await doctor.getByRole('button', { name: 'Nạp dữ liệu bệnh viện' }).click()
  await doctor.getByRole('button', { name: 'Chạy hỗ trợ chuyên môn' }).click()
  await doctor.locator('.ai-box').nth(3).waitFor()
  assert.equal(await doctor.locator('.ai-box').count(), 4)
  await shot(doctor, '07-ai-cdss')
  await doctor.getByRole('button', { name: /Đồng ý toàn bộ/ }).click()
  await doctor.locator('.review-accepted').nth(3).waitFor()
  pass('TC-04', '4 khối gợi ý, đồng ý toàn bộ 4/4')

  // TC-05
  const followUp = doctor.locator('input[type=datetime-local]')
  const inTwoWeeks = new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10) + 'T08:30'
  const result = doctor.getByPlaceholder('Chẩn đoán xác định...')
  await doctor.getByPlaceholder('Diễn tiến lâm sàng, tiếng tim, rale phổi...').fill('Tỉnh, tiếp xúc tốt. T1, T2 rõ, không rale.')
  await result.fill('Theo dõi suy tim NYHA II.')
  if (!await doctor.getByPlaceholder('Tên thuốc (vd: Bisoprolol)').count()) await doctor.getByRole('button', { name: /Thêm thuốc/ }).click()
  await doctor.getByPlaceholder('Tên thuốc (vd: Bisoprolol)').first().fill('Bisoprolol')
  await doctor.getByPlaceholder(/Liều mỗi lần/).first().fill('2.5 mg × 1 viên')
  await doctor.getByPlaceholder(/Chế độ ăn, theo dõi/).fill('Ăn nhạt, cân mỗi sáng.')
  await followUp.fill(inTwoWeeks)
  await doctor.getByRole('button', { name: 'Lưu bản nháp' }).click()
  await doctor.getByText(/Lịch sử phiên bản/).waitFor()
  await doctor.waitForLoadState('networkidle')
  await result.fill('Nội dung bản 2, sẽ bị khôi phục về bản 1.')
  await followUp.fill('')
  await doctor.getByRole('button', { name: 'Lưu bản nháp' }).click()
  await doctor.waitForLoadState('networkidle')
  await doctor.waitForTimeout(400)
  const restoreButtons = doctor.getByRole('button', { name: /[Kk]hôi phục/ })
  await restoreButtons.last().click()
  await doctor.getByText('Đã khôi phục phiên bản').waitFor()
  await doctor.waitForLoadState('networkidle')
  assert.equal(await result.inputValue(), 'Theo dõi suy tim NYHA II.')
  assert.equal(await followUp.inputValue(), inTwoWeeks, 'BUG-03: ô hẹn tái khám trống sau khi khôi phục')
  await shot(doctor, '08-ket-luan-phien-ban')
  pass('TC-05', 'khôi phục bản 1 đúng nội dung và ngày tái khám')

  // TC-06
  await patient.getByRole('button', { name: /Quay lại/ }).click()
  await patient.getByRole('button', { name: 'Lượt khám & Kết quả' }).or(patient.locator('.nav-item').nth(4)).first().click()
  await patient.waitForLoadState('networkidle')
  assert.equal(await patient.getByText('Theo dõi suy tim NYHA II.').count(), 0, 'nháp bị lộ')
  await doctor.getByRole('button', { name: /Công bố cho bệnh nhân/ }).click()
  await doctor.getByText(/Đã công bố cho bệnh nhân/).first().waitFor()
  await patient.getByRole('button', { name: /Quay lại/ }).click()
  await patient.locator('.nav-item').nth(4).click()
  await patient.getByText('Theo dõi suy tim NYHA II.').first().waitFor()
  await shot(patient, '09-ket-qua-kham')
  pass('TC-06', 'nháp bị ẩn, công bố xong bệnh nhân thấy kết luận')

  // TC-07
  await patient.getByRole('button', { name: /Quay lại/ }).click()
  await patient.locator('.nav-item').nth(3).click()
  await shot(patient, '10-lich-tai-kham')
  await patient.getByRole('button', { name: /Quay lại/ }).click()
  await patient.locator('.nav-item').nth(2).click()
  await shot(patient, '11-thuoc')
  const history = await login('patient2', 'BN0001')
  await shot(history, '12-benh-nhan-tong-quan')
  await history.locator('.nav-item').nth(1).click()
  await history.getByText('68.9').first().waitFor()
  await shot(history, '13-lich-su-sinh-hieu')
  pass('TC-07', 'lịch sử sinh hiệu hiện các lần đo tại quầy')

  // TC-08: ngưỡng cảnh báo riêng cho từng bệnh nhân
  await doctor.reload()
  await doctor.locator('.nav-item').nth(1).click()
  await shot(doctor, '14-danh-sach-benh-nhan')
  await doctor.getByPlaceholder(/Tìm theo tên/).fill('BN0001')
  await doctor.getByRole('button', { name: /Chi tiết|Xem/ }).first().click()
  await doctor.locator('.trend-chart').first().waitFor()
  await doctor.locator('input[name=weightGainKg]').fill('1')
  await doctor.locator('input[name=weightWindowDays]').fill('7')
  await doctor.getByRole('button', { name: 'Lưu ngưỡng' }).click()
  await doctor.getByText('Đã lưu ngưỡng').waitFor()
  await doctor.getByText(/[Tt]ăng 1[.,]4 kg/).first().waitFor()
  await shot(doctor, '15-nguong-va-xu-huong')
  await doctor.reload()
  await doctor.locator('.nav-item').nth(2).click()
  await shot(doctor, '16-canh-bao')
  pass('TC-08', 'ngưỡng riêng (tăng 1 kg trong 7 ngày) tạo cảnh báo tăng cân cho BN0001')

  await doctor.reload()
  await doctor.locator('.nav-item').nth(3).click()
  await shot(doctor, '17-lich-hen-kham')
  await doctor.reload()
  await doctor.locator('.nav-item').nth(5).click()
  await doctor.locator('.schedule-row').first().waitFor()
  await shot(doctor, '18-lich-lam-viec')

  await browser.close()
  assert.deepEqual(errors, [], 'Lỗi trên trình duyệt')
  console.log('Không có lỗi JavaScript, hộp thoại lỗi hay HTTP 5xx.')
}

main().catch((error) => { console.error(error); process.exit(1) })
