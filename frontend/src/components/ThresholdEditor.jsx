import { useEffect, useState } from 'react'

const FIELDS = [
  { key: 'systolicHigh', label: 'Huyết áp tâm thu từ', unit: 'mmHg', step: 1 },
  { key: 'heartRateHigh', label: 'Nhịp tim từ', unit: 'lần/phút', step: 1 },
  { key: 'spo2Low', label: 'SpO₂ từ mức này trở xuống', unit: '%', step: 1 },
  { key: 'weightGainKg', label: 'Tăng cân từ', unit: 'kg', step: 0.1 },
  { key: 'weightWindowDays', label: 'So với các lần đo trong', unit: 'ngày trước', step: 1 },
  { key: 'baselineWeight', label: 'Cân nặng mục tiêu (nếu có)', unit: 'kg', step: 0.1 },
]

const toForm = (t) => Object.fromEntries(FIELDS.map(({ key }) => [key, t[key] ?? '']))

// Bác sĩ chỉnh ngưỡng cảnh báo riêng cho một bệnh nhân (khảo sát 19/12: 9/13 muốn ngưỡng theo bệnh nhân).
function ThresholdEditor({ userId, authToken, onSaved }) {
  const [form, setForm] = useState(null)
  const [isCustom, setIsCustom] = useState(false)
  const [status, setStatus] = useState(null)

  const request = async (method, body) => {
    const response = await fetch(`/api/patients/${userId}/alert-thresholds`, {
      method,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${authToken}` },
      body: body ? JSON.stringify(body) : undefined,
    })
    const data = await response.json()
    if (!response.ok) throw new Error(data.message)
    setForm(toForm(data.thresholds))
    setIsCustom(data.thresholds.isCustom)
  }

  useEffect(() => {
    request('GET').catch((error) => setStatus({ error: true, text: error.message }))
  }, [userId, authToken])

  const submit = async (method, body, text) => {
    try {
      await request(method, body)
      setStatus({ text })
      onSaved?.()
    } catch (error) {
      setStatus({ error: true, text: error.message })
    }
  }

  return (
    <section className="feature-card" style={{ marginBottom: '24px' }}>
      <div className="section-title">
        <div>
          <h2>Ngưỡng cảnh báo của bệnh nhân này</h2>
          <p>{isCustom ? 'Đang dùng ngưỡng bác sĩ đặt riêng.' : 'Đang dùng ngưỡng mặc định của phòng khám.'} Triệu chứng khó thở, phù, đau ngực luôn được cảnh báo.</p>
        </div>
        <span className={isCustom ? 'alert-badge threshold-custom' : 'normal-badge'}>{isCustom ? 'Đặt riêng' : 'Mặc định'}</span>
      </div>

      {form && (
        <form onSubmit={(e) => { e.preventDefault(); submit('PUT', form, 'Đã lưu ngưỡng. Cảnh báo được tính lại theo ngưỡng mới.') }}>
          <div className="threshold-grid">
            {FIELDS.map(({ key, label, unit, step }) => (
              <label key={key}>
                <span>{label}</span>
                <div>
                  <input type="number" step={step} name={key} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
                  <em>{unit}</em>
                </div>
              </label>
            ))}
          </div>
          <div className="threshold-actions">
            <button type="submit" className="primary-action">Lưu ngưỡng</button>
            {isCustom && <button type="button" className="threshold-reset" onClick={() => submit('DELETE', undefined, 'Đã đặt lại về ngưỡng mặc định.')}>Đặt lại mặc định</button>}
            {status && <span role="status" style={{ color: status.error ? 'var(--danger-700)' : 'var(--slate-600)', fontSize: '13px' }}>{status.text}</span>}
          </div>
        </form>
      )}
      {!form && status?.error && <p style={{ color: 'var(--danger-700)' }}>{status.text}</p>}
    </section>
  )
}

export default ThresholdEditor
