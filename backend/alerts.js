// Ngưỡng cảnh báo sinh hiệu: giá trị mặc định + ngưỡng bác sĩ chỉnh riêng cho từng bệnh nhân.
// Bắt nguồn từ khảo sát 19/12/2026 (N = 13): 11/13 chọn cảnh báo bất thường là chức năng ưu tiên,
// 9/13 muốn ngưỡng chỉnh theo bệnh nhân. Trước đây cân nặng dùng một mốc chung 68,8 kg cho mọi người.
// Giá trị mặc định chỉ phục vụ trình diễn, chưa được thẩm định lâm sàng.

const DEFAULT_THRESHOLDS = Object.freeze({
  systolicHigh: 160, // mmHg, cảnh báo khi >=
  heartRateHigh: 100, // lần/phút, cảnh báo khi >=
  spo2Low: 93, // %, cảnh báo khi <=
  weightGainKg: 2, // kg tăng so với mốc so sánh, cảnh báo khi >=
  weightWindowDays: 3, // số ngày nhìn lại để lấy mốc so sánh
  baselineWeight: null, // cân nặng mục tiêu bác sĩ đặt; có thì dùng làm mốc thay cho số đo trước
})

const LIMITS = {
  systolicHigh: [90, 250, 'Ngưỡng huyết áp tâm thu'],
  heartRateHigh: [50, 200, 'Ngưỡng nhịp tim'],
  spo2Low: [70, 99, 'Ngưỡng SpO₂'],
  weightGainKg: [0.5, 20, 'Mức tăng cân'],
  weightWindowDays: [1, 30, 'Số ngày so sánh cân nặng'],
  baselineWeight: [20, 300, 'Cân nặng mục tiêu'],
}
const INTEGER_FIELDS = ['systolicHigh', 'heartRateHigh', 'spo2Low', 'weightWindowDays']

function normalizeThresholds(body = {}) {
  const thresholds = {}
  for (const [field, [min, max, label]] of Object.entries(LIMITS)) {
    const raw = body?.[field]
    if (raw === undefined || raw === null || raw === '') {
      thresholds[field] = DEFAULT_THRESHOLDS[field]
      continue
    }
    const value = Number(raw)
    if (!Number.isFinite(value) || value < min || value > max) return { error: `${label} phải nằm trong khoảng ${min}–${max}.` }
    if (INTEGER_FIELDS.includes(field) && !Number.isInteger(value)) return { error: `${label} phải là số nguyên.` }
    thresholds[field] = value
  }
  return { thresholds }
}

function fromRow(row) {
  if (!row) return { ...DEFAULT_THRESHOLDS, isCustom: false }
  return {
    systolicHigh: row.systolic_high, heartRateHigh: row.heart_rate_high, spo2Low: row.spo2_low,
    weightGainKg: row.weight_gain_kg, weightWindowDays: row.weight_window_days, baselineWeight: row.baseline_weight,
    isCustom: true, updatedAt: row.updated_at,
  }
}

async function getThresholds(db, patientId) {
  return fromRow(await db.prepare('SELECT * FROM alert_thresholds WHERE patient_id = ?').get(patientId))
}

async function getAllThresholds(db) {
  const rows = await db.prepare('SELECT * FROM alert_thresholds').all()
  const byPatient = new Map(rows.map((row) => [Number(row.patient_id), fromRow(row)]))
  return (patientId) => byPatient.get(Number(patientId)) || fromRow(null)
}

async function saveThresholds(db, patientId, t, userId) {
  await db.prepare(`
    INSERT INTO alert_thresholds (patient_id, systolic_high, heart_rate_high, spo2_low, weight_gain_kg, weight_window_days, baseline_weight, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT (patient_id) DO UPDATE SET
      systolic_high = excluded.systolic_high, heart_rate_high = excluded.heart_rate_high, spo2_low = excluded.spo2_low,
      weight_gain_kg = excluded.weight_gain_kg, weight_window_days = excluded.weight_window_days,
      baseline_weight = excluded.baseline_weight, updated_by = excluded.updated_by, updated_at = CURRENT_TIMESTAMP
  `).run(patientId, t.systolicHigh, t.heartRateHigh, t.spo2Low, t.weightGainKg, t.weightWindowDays, t.baselineWeight, userId)
}

async function resetThresholds(db, patientId) {
  await db.prepare('DELETE FROM alert_thresholds WHERE patient_id = ?').run(patientId)
}

// Cân nặng thấp nhất của các lần đo trước, trong số ngày nhìn lại của bệnh nhân. `v` là bí danh bảng vitals ở câu ngoài.
const previousWeightSql = (v) => `(
  SELECT MIN(prev.weight) FROM vitals prev
  WHERE prev.user_id = ${v}.user_id AND prev.id < ${v}.id
    AND julianday(prev.created_at) >= julianday(${v}.created_at) - COALESCE(
      (SELECT weight_window_days FROM alert_thresholds WHERE patient_id = ${v}.user_id), ${DEFAULT_THRESHOLDS.weightWindowDays}))`

const kg = (value) => `${Number(value.toFixed(1)).toString().replace('.', ',')} kg`

// So một lần đo với ngưỡng; trả danh sách { code, message }, rỗng nếu không có gì bất thường.
function evaluateVitals(reading, thresholds = DEFAULT_THRESHOLDS, previousWeight = null) {
  if (!reading || reading.weight == null) return []
  const alerts = []
  const reference = thresholds.baselineWeight ?? previousWeight
  if (reference != null) {
    const gain = Math.round((reading.weight - reference) * 10) / 10
    if (gain >= thresholds.weightGainKg) {
      const against = thresholds.baselineWeight != null ? `cân nặng mục tiêu ${kg(reference)}` : `${thresholds.weightWindowDays} ngày trước đó`
      alerts.push({ code: 'WEIGHT_GAIN', message: `Tăng ${kg(gain)} so với ${against}` })
    }
  }
  if (reading.systolic >= thresholds.systolicHigh) alerts.push({ code: 'SYSTOLIC_HIGH', message: `Huyết áp tâm thu ${reading.systolic} mmHg (ngưỡng ${thresholds.systolicHigh})` })
  if (reading.heartRate >= thresholds.heartRateHigh) alerts.push({ code: 'HEART_RATE_HIGH', message: `Nhịp tim ${reading.heartRate} lần/phút (ngưỡng ${thresholds.heartRateHigh})` })
  if (reading.spo2 <= thresholds.spo2Low) alerts.push({ code: 'SPO2_LOW', message: `SpO₂ ${reading.spo2}% (ngưỡng ${thresholds.spo2Low}%)` })
  if (reading.dyspnea) alerts.push({ code: 'DYSPNEA', message: 'Khó thở' })
  if (reading.edema) alerts.push({ code: 'EDEMA', message: 'Phù chi dưới' })
  if (reading.chestPain) alerts.push({ code: 'CHEST_PAIN', message: 'Đau tức ngực' })
  return alerts
}

module.exports = {
  DEFAULT_THRESHOLDS, normalizeThresholds, getThresholds, getAllThresholds, saveThresholds, resetThresholds,
  previousWeightSql, evaluateVitals,
}
