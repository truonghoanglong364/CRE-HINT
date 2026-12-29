import { formatDateTime } from '../date'
import { alertMessages, hasAlertCode, isAbnormal } from '../alerts'
import ThresholdEditor from '../components/ThresholdEditor'
import TrendChart from '../components/TrendChart'
import { useEffect, useState } from 'react'
import {
  ArrowLeftIcon,
  PrinterIcon,
  ScaleIcon,
  BloodPressureIcon,
  PulseIcon,
  OxygenIcon,
  AlertTriangleIcon
} from '../components/Icons'
import { SLOT_LABELS, SKIP_REASON_LABELS, adherenceTone, formatShortDate, formatSlots } from '../medication'

const EMPTY_VITALS = {
  weight: null,
  systolic: null,
  diastolic: null,
  heartRate: null,
  spo2: null,
  dyspnea: false,
  edema: false,
  chestPain: false,
}

function PatientDetail({ patient, authToken, vitals, hasAlert, onBack }) {
  const [history, setHistory] = useState([])
  const [thresholds, setThresholds] = useState(null)
  const [thresholdVersion, setThresholdVersion] = useState(0)
  const [medReport, setMedReport] = useState(null)
  const [exporting, setExporting] = useState(false)
  const currentVitals = patient
    ? patient.weight != null ? patient : EMPTY_VITALS
    : vitals
  const hasCurrentVitals = currentVitals.weight != null
  // Lịch sử vừa tải mang cảnh báo tính theo ngưỡng mới nhất; chưa có thì dùng dữ liệu từ danh sách.
  const vitalAlerts = history[0]?.alerts ?? currentVitals.vitalAlerts ?? currentVitals.alerts ?? []
  const currentAlert = hasCurrentVitals ? isAbnormal(vitalAlerts) : !patient && hasAlert
  const flagged = (code) => hasAlertCode(vitalAlerts, code)

  useEffect(() => {
    if (!patient?.userId) return

    const loadHistory = async () => {
      try {
        const response = await fetch(
          `/api/vitals?userId=${patient.userId}`,
          { headers: { Authorization: `Bearer ${authToken}` } }
        )
        const data = await response.json()
        if (response.ok) {
          setHistory(data.vitals || [])
          setThresholds(data.thresholds)
        }
      } catch (error) {
        console.error('Không thể tải lịch sử chỉ số:', error)
      }
    }

    const loadMedications = async () => {
      try {
        const response = await fetch(`/api/patients/${patient.userId}/medications?days=7`, {
          headers: { Authorization: `Bearer ${authToken}` },
        })
        const data = await response.json()
        if (response.ok) setMedReport(data)
      } catch (error) {
        console.error('Không thể tải dữ liệu dùng thuốc:', error)
      }
    }

    loadHistory()
    loadMedications()
  }, [patient?.userId, authToken, thresholdVersion])

  const exportRecord = async () => {
    if (!patient?.userId) return
    setExporting(true)
    try {
      const response = await fetch(`/api/patients/${patient.userId}/export`, {
        headers: { Authorization: `Bearer ${authToken}` },
      })
      const data = await response.json()
      if (!response.ok) { alert(data.message); return }

      const p = data.patient
      let html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Bệnh án suy tim - ${p.fullName}</title>
<style>
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; max-width: 820px; margin: 0 auto; padding: 36px; color: #0f172a; line-height: 1.5; }
h1 { color: #0284c7; border-bottom: 2px solid #0284c7; padding-bottom: 10px; font-size: 22px; margin-bottom: 20px; }
h2 { color: #334155; margin-top: 24px; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; font-size: 16px; }
table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
th, td { text-align: left; padding: 10px 12px; border: 1px solid #e2e8f0; }
th { background: #f8fafc; font-weight: 600; color: #475569; }
.info-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin: 14px 0; font-size: 14px; }
.info-item span { color: #64748b; font-size: 12px; display: block; }
.info-item strong { color: #0f172a; font-size: 14px; }
.stamp { text-align: right; color: #94a3b8; font-size: 12px; margin-top: 40px; border-top: 1px dashed #cbd5e1; padding-top: 14px; }
@media print { body { padding: 16px; } }
</style></head><body>`
      html += `<h1>BỆNH ÁN ĐIỆN TỬ THEO DÕI SUY TIM (CRE-HINT)</h1>`
      html += `<div class="info-grid">`
      html += `<div class="info-item"><span>Họ và tên bệnh nhân</span><strong>${p.fullName}</strong></div>`
      html += `<div class="info-item"><span>Mã số bệnh nhân</span><strong>${p.patientCode || 'Chưa cấp'}</strong></div>`
      html += `<div class="info-item"><span>Ngày sinh</span><strong>${p.dateOfBirth || 'Chưa cập nhật'}</strong></div>`
      html += `<div class="info-item"><span>Giới tính</span><strong>${p.gender || 'Chưa cập nhật'}</strong></div>`
      html += `<div class="info-item"><span>Điện thoại liên hệ</span><strong>${p.phone || 'Chưa cập nhật'}</strong></div>`
      html += `<div class="info-item"><span>Địa chỉ cư trú</span><strong>${p.address || 'Chưa cập nhật'}</strong></div>`
      html += `</div>`

      if (data.vitals.length > 0) {
        html += `<h2>Lịch sử theo dõi sinh hiệu từ xa</h2><table><tr><th>Thời gian đo</th><th>Cân nặng</th><th>Huyết áp</th><th>Nhịp tim</th><th>SpO₂</th><th>Triệu chứng ghi nhận</th></tr>`
        for (const v of data.vitals) {
          const syms = []
          if (v.dyspnea) syms.push('Khó thở')
          if (v.edema) syms.push('Phù chi dưới')
          if (v.chestPain) syms.push('Đau ngực')
          html += `<tr><td>${formatDateTime(v.createdAt)}</td><td>${v.weight} kg</td><td>${v.systolic}/${v.diastolic} mmHg</td><td>${v.heartRate} bpm</td><td>${v.spo2}%</td><td>${syms.join(', ') || 'Không ghi nhận'}</td></tr>`
        }
        html += `</table>`
      }

      if (data.visits.length > 0) {
        html += `<h2>Lịch sử khám & Kết luận bác sĩ chuyên khoa</h2>`
        for (const v of data.visits) {
          html += `<div style="margin:14px 0;padding:14px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc">`
          html += `<strong>Ngày khám: ${v.visitDate}</strong> · ${v.specialty} · Trạng thái: <em>${v.status}</em>`
          if (v.doctorName) html += ` · BS: ${v.doctorName}`
          if (v.reason) html += `<p><strong>Lý do đến khám:</strong> ${v.reason}</p>`
          if (v.examNotes) html += `<p><strong>Khám lâm sàng:</strong> ${v.examNotes}</p>`
          if (v.resultText) html += `<p><strong>Kết luận chẩn đoán:</strong> ${v.resultText}</p>`
          if (v.prescriptionItems?.length) {
            html += `<p><strong>Đơn thuốc chỉ định:</strong></p><table><tr><th>Thuốc</th><th>Liều</th><th>Buổi uống</th><th>Thời gian</th><th>Cách dùng</th></tr>`
            for (const item of v.prescriptionItems) {
              html += `<tr><td>${escapeHtml(item.drugName)}</td><td>${escapeHtml(item.dose)}</td><td>${formatSlots(item.slots)}</td><td>${item.durationDays ? `${item.durationDays} ngày` : 'Dài hạn'}</td><td>${escapeHtml(item.instructions)}</td></tr>`
            }
            html += `</table>`
          }
          if (v.prescription) html += `<p><strong>Lời dặn & hướng dẫn:</strong><br>${v.prescription.replace(/\n/g, '<br>')}</p>`
          if (v.followUpAt) html += `<p><strong>Lịch tái khám:</strong> ${formatDateTime(v.followUpAt)}</p>`
          html += `</div>`
        }
      }

      html += `<p class="stamp">Hồ sơ trích xuất tự động từ Hệ thống CRE-HINT lúc: ${new Date().toLocaleString('vi-VN')}</p></body></html>`

      const blob = new Blob([html], { type: 'text/html' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `benh-an-${p.patientCode || p.fullName}.html`
      a.click()
      URL.revokeObjectURL(url)
    } catch (error) {
      alert('Không thể xuất bệnh án: ' + error.message)
    } finally {
      setExporting(false)
    }
  }

  const symptoms = []
  if (currentVitals.dyspnea) symptoms.push('Khó thở khi gắng sức / nằm')
  if (currentVitals.edema) symptoms.push('Phù 2 chi dưới')
  if (currentVitals.chestPain) symptoms.push('Đau tức ngực')

  return (
    <div className="feature-page">
      <div className="feature-container">
        <button className="back-button" onClick={onBack}>
          <ArrowLeftIcon size={16} />
          <span>Quay lại trang tổng quan</span>
        </button>

        {/* Patient Profile Header Card */}
        <section className="feature-card" style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px', flexWrap: 'wrap' }}>
            <div className="patient-avatar" style={{ width: '64px', height: '64px', fontSize: '20px' }}>
              {patient?.fullName?.slice(0, 2).toUpperCase() || 'BN'}
            </div>

            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <h1 style={{ fontSize: '24px', margin: 0, color: 'var(--slate-900)' }}>
                  {patient?.fullName || 'Hồ sơ bệnh nhân'}
                </h1>
                <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--primary)', background: 'var(--primary-50)', padding: '3px 10px', borderRadius: 'var(--radius-pill)' }}>
                  {patient?.patientCode || 'Chưa cấp mã'}
                </span>
              </div>
              <p style={{ margin: '4px 0 0', color: 'var(--slate-500)', fontSize: '14px' }}>
                Giới tính: <strong>{patient?.gender || 'Chưa cập nhật'}</strong> · Ngày sinh: <strong>{patient?.dateOfBirth || 'Chưa cập nhật'}</strong> · SĐT: <strong>{patient?.phone || patient?.email || 'Chưa cập nhật'}</strong>
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <span className={currentAlert ? 'alert-badge' : 'normal-badge'}>
                ● {currentAlert ? 'Cần chú ý' : hasCurrentVitals ? 'Ổn định' : 'Chưa có chỉ số'}
              </span>

              {patient?.userId && authToken && (
                <button
                  className="primary-action"
                  onClick={exportRecord}
                  disabled={exporting}
                  style={{ background: 'var(--slate-800)' }}
                >
                  <PrinterIcon size={16} />
                  <span>{exporting ? 'Đang trích xuất...' : 'Xuất bệnh án (HTML/In)'}</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Alert Alert Banner */}
        {currentAlert && (
          <div className="status-banner alert-banner">
            <div className="status-icon alert-icon">
              <AlertTriangleIcon size={22} />
            </div>
            <div>
              <strong>Lần đo gần nhất có dấu hiệu cần chú ý</strong>
              <p>{alertMessages(vitalAlerts).join(' · ')}</p>
            </div>
          </div>
        )}

        {/* Latest Vitals Grid */}
        <section className="feature-card">
          <div className="section-title">
            <div>
              <h2>Chỉ số sinh hiệu gần nhất</h2>
              <p>Dữ liệu bệnh nhân vừa truyền về hệ thống</p>
            </div>
          </div>

          <div className="vital-grid">
            <div className={`vital-card ${flagged('WEIGHT_GAIN') ? 'vital-card-alert' : ''}`}>
              <div className="vital-top">
                <span className="vital-icon"><ScaleIcon size={20} /></span>
                <span className={flagged('WEIGHT_GAIN') ? 'alert-badge' : 'normal-badge'}>
                  ● {flagged('WEIGHT_GAIN') ? 'Tăng cân' : 'Bình thường'}
                </span>
              </div>
              <p>Cân nặng</p>
              <div className="vital-value-row">
                <strong>{currentVitals.weight ?? '--'}</strong>
                <span className="unit">kg</span>
              </div>
            </div>

            <div className={`vital-card ${flagged('SYSTOLIC_HIGH') ? 'vital-card-alert' : ''}`}>
              <div className="vital-top">
                <span className="vital-icon"><BloodPressureIcon size={20} /></span>
                <span className={flagged('SYSTOLIC_HIGH') ? 'alert-badge' : 'normal-badge'}>
                  ● {flagged('SYSTOLIC_HIGH') ? 'Huyết áp cao' : 'Bình thường'}
                </span>
              </div>
              <p>Huyết áp</p>
              <div className="vital-value-row">
                <strong>{currentVitals.systolic != null ? `${currentVitals.systolic}/${currentVitals.diastolic}` : '--'}</strong>
                <span className="unit">mmHg</span>
              </div>
            </div>

            <div className={`vital-card ${flagged('HEART_RATE_HIGH') ? 'vital-card-alert' : ''}`}>
              <div className="vital-top">
                <span className="vital-icon"><PulseIcon size={20} /></span>
                <span className={flagged('HEART_RATE_HIGH') ? 'alert-badge' : 'normal-badge'}>
                  ● {flagged('HEART_RATE_HIGH') ? 'Nhịp nhanh' : 'Bình thường'}
                </span>
              </div>
              <p>Nhịp tim</p>
              <div className="vital-value-row">
                <strong>{currentVitals.heartRate ?? '--'}</strong>
                <span className="unit">bpm</span>
              </div>
            </div>

            <div className={`vital-card ${flagged('SPO2_LOW') ? 'vital-card-alert' : ''}`}>
              <div className="vital-top">
                <span className="vital-icon"><OxygenIcon size={20} /></span>
                <span className={flagged('SPO2_LOW') ? 'alert-badge' : 'normal-badge'}>
                  ● {flagged('SPO2_LOW') ? 'Thiếu oxy' : 'Bình thường'}
                </span>
              </div>
              <p>SpO₂</p>
              <div className="vital-value-row">
                <strong>{currentVitals.spo2 ?? '--'}</strong>
                <span className="unit">%</span>
              </div>
            </div>
          </div>
        </section>

        {patient?.userId && history.length > 0 && (
          <section className="feature-card" style={{ marginBottom: '24px' }}>
            <div className="section-title">
              <div>
                <h2>Xu hướng sinh hiệu</h2>
                <p>Vẽ từ các lần đo tại quầy tiếp nhận</p>
              </div>
            </div>
            <div className="trend-grid">
              <TrendChart records={history} metric="weight" />
              <TrendChart records={history} metric="systolic" threshold={thresholds?.systolicHigh} />
              <TrendChart records={history} metric="heartRate" threshold={thresholds?.heartRateHigh} />
              <TrendChart records={history} metric="spo2" threshold={thresholds?.spo2Low} />
            </div>
          </section>
        )}

        {patient?.userId && authToken && (
          <ThresholdEditor userId={patient.userId} authToken={authToken} onSaved={() => setThresholdVersion((n) => n + 1)} />
        )}

        {/* Symptoms and Meds */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
          <section className="feature-card">
            <h2 style={{ fontSize: '18px', color: 'var(--slate-900)', marginBottom: '14px' }}>
              Triệu chứng cơ năng ghi nhận
            </h2>
            {symptoms.length > 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                {symptoms.map((symptom, idx) => (
                  <div
                    key={idx}
                    style={{
                      padding: '10px 14px',
                      background: 'var(--danger-50)',
                      border: '1px solid var(--danger-200)',
                      borderRadius: 'var(--radius-md)',
                      color: 'var(--danger-700)',
                      fontWeight: '600',
                      fontSize: '13px'
                    }}
                  >
                    ⚠ {symptom}
                  </div>
                ))}
              </div>
            ) : (
              <div style={{ padding: '16px', background: 'var(--success-50)', borderRadius: 'var(--radius-md)', color: 'var(--success-700)', fontSize: '13px', fontWeight: 'bold' }}>
                ✓ Không ghi nhận triệu chứng khó thở, phù hay đau ngực.
              </div>
            )}
          </section>

          <section className="feature-card">
            <h2 style={{ fontSize: '18px', color: 'var(--slate-900)', marginBottom: '14px' }}>
              Đơn thuốc đang dùng
            </h2>
            <CurrentMedications report={medReport} />
          </section>
        </div>

        {medReport && <MedicationAdherence report={medReport} />}

        {/* History Table */}
        <section className="feature-card">
          <div className="section-title">
            <div>
              <h2>Lịch sử sinh hiệu đã ghi nhận ({history.length} lần đo)</h2>
              <p>Biến thiên các chỉ số theo thời gian để đánh giá đáp ứng điều trị.</p>
            </div>
          </div>

          {history.length === 0 ? (
            <p style={{ color: 'var(--slate-400)', fontStyle: 'italic' }}>Chưa có lịch sử đo sinh hiệu nào.</p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '13px' }}>
                <thead>
                  <tr style={{ background: 'var(--slate-50)', borderBottom: '1.5px solid var(--slate-200)', color: 'var(--slate-500)', fontSize: '12px', textTransform: 'uppercase' }}>
                    <th style={{ padding: '10px 14px' }}>Thời gian đo</th>
                    <th style={{ padding: '10px 14px' }}>Cân nặng</th>
                    <th style={{ padding: '10px 14px' }}>Huyết áp</th>
                    <th style={{ padding: '10px 14px' }}>Nhịp tim</th>
                    <th style={{ padding: '10px 14px' }}>SpO₂</th>
                    <th style={{ padding: '10px 14px' }}>Triệu chứng kèm theo</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((record) => {
                    const syms = []
                    if (record.dyspnea) syms.push('Khó thở')
                    if (record.edema) syms.push('Phù')
                    if (record.chestPain) syms.push('Đau ngực')

                    return (
                      <tr key={record.id} style={{ borderBottom: '1px solid var(--slate-100)' }}>
                        <td style={{ padding: '12px 14px', color: 'var(--slate-600)' }}>
                          {formatDateTime(record.createdAt)}
                        </td>
                        <td style={{ padding: '12px 14px', fontWeight: 'bold' }}>
                          {record.weight} kg
                        </td>
                        <td style={{ padding: '12px 14px', fontWeight: 'bold' }}>
                          {record.systolic}/{record.diastolic} mmHg
                        </td>
                        <td style={{ padding: '12px 14px' }}>
                          {record.heartRate} bpm
                        </td>
                        <td style={{ padding: '12px 14px' }}>
                          {record.spo2}%
                        </td>
                        <td style={{ padding: '12px 14px' }}>
                          {syms.length > 0 ? (
                            <span style={{ color: 'var(--danger-700)', fontWeight: 'bold' }}>
                              ⚠ {syms.join(', ')}
                            </span>
                          ) : (
                            <span style={{ color: 'var(--slate-400)' }}>Không có</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]))
}

function CurrentMedications({ report }) {
  if (!report) return <p className="med-muted">Đang tải đơn thuốc...</p>
  const current = report.medications.filter((m) => m.current)
  if (current.length === 0) {
    return <p className="med-muted">Bệnh nhân chưa có đơn thuốc đang dùng.</p>
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
      {current.map((med) => (
        <div key={med.id} style={{ padding: '10px 14px', background: 'var(--slate-50)', borderRadius: 'var(--radius-md)', border: '1px solid var(--slate-200)' }}>
          <strong style={{ fontSize: '14px', color: 'var(--slate-900)' }}>{med.drugName} {med.dose}</strong>
          <p style={{ margin: 0, fontSize: '12px', color: 'var(--slate-500)' }}>
            {formatSlots(med.slots)} · {med.endDate ? `đến ${formatShortDate(med.endDate)}` : 'dài hạn'}
            {med.instructions ? ` · ${med.instructions}` : ''}
          </p>
        </div>
      ))}
      <small style={{ color: 'var(--slate-400)' }}>
        Kê bởi BS. {current[0].prescribedByName || '—'} từ {formatShortDate(current[0].startDate)}
      </small>
    </div>
  )
}

const CELL_ICONS = { taken: '✓', skipped: '✕', missed: '!', pending: '○' }
const CELL_TITLES = { taken: 'Đã uống', skipped: 'Bỏ liều (có báo)', missed: 'Bỏ lỡ (không ghi nhận)', pending: 'Chưa đến giờ / chưa ghi nhận' }

function MedicationAdherence({ report }) {
  const rows = report.medications
    .filter((med) => Object.keys(med.cells).length > 0)
    .flatMap((med) => med.slots.map((slot) => ({ med, slot })))
  const skips = rows.flatMap(({ med, slot }) =>
    report.dates
      .filter((date) => med.cells[date]?.[slot]?.status === 'skipped')
      .map((date) => ({ date, slot, med, ...med.cells[date][slot] })))
    .sort((a, b) => b.date.localeCompare(a.date))
  const { summary } = report

  return (
    <section className="feature-card">
      <div className="section-title">
        <div>
          <h2>Theo dõi dùng thuốc 7 ngày</h2>
          <p>Bệnh nhân tự ghi nhận từng liều trên ứng dụng. Liều quá ngày không ghi nhận được tính là bỏ lỡ.</p>
        </div>
        <span className={`adherence-chip tone-${adherenceTone(summary.adherence)}`}>
          Tuân thủ: {summary.adherence != null ? `${summary.adherence}%` : '—'}
        </span>
      </div>

      {report.alerts.length > 0 && (
        <div className="adherence-alerts">
          {report.alerts.map((alert, i) => <div key={i}>⚠ {alert.message}</div>)}
        </div>
      )}

      {rows.length === 0 ? (
        <p className="med-muted">Chưa có dữ liệu dùng thuốc trong 7 ngày qua.</p>
      ) : (
        <>
          <div className="adherence-stats">
            <span className="stat-taken">✓ Đã uống: <b>{summary.taken}</b></span>
            <span className="stat-skipped">✕ Bỏ liều có báo: <b>{summary.skipped}</b></span>
            <span className="stat-missed">! Bỏ lỡ: <b>{summary.missed}</b></span>
            <span className="stat-pending">○ Chưa đến giờ: <b>{summary.pending}</b></span>
          </div>

          <div style={{ overflowX: 'auto' }}>
            <table className="adherence-grid">
              <thead>
                <tr>
                  <th>Thuốc · buổi</th>
                  {report.dates.map((date) => (
                    <th key={date} className={date === report.today ? 'is-today' : ''}>
                      {date === report.today ? 'Hôm nay' : formatShortDate(date)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(({ med, slot }) => (
                  <tr key={`${med.id}-${slot}`}>
                    <td>
                      <strong>{med.drugName}</strong> {med.dose}
                      <small> · {SLOT_LABELS[slot]}{med.current ? '' : ' · đơn cũ'}</small>
                    </td>
                    {report.dates.map((date) => {
                      const cell = med.cells[date]?.[slot]
                      if (!cell) return <td key={date} className="cell-none" />
                      const detail = cell.status === 'skipped'
                        ? `${CELL_TITLES.skipped}: ${SKIP_REASON_LABELS[cell.skipReason]}${cell.note ? ` – ${cell.note}` : ''}`
                        : CELL_TITLES[cell.status]
                      return (
                        <td key={date} className={`cell-${cell.status}`} title={detail}>
                          {CELL_ICONS[cell.status]}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {skips.length > 0 && (
            <div className="skip-log">
              <strong>Nhật ký bỏ liều do bệnh nhân báo</strong>
              {skips.map((s) => (
                <div key={`${s.med.id}-${s.date}-${s.slot}`} className={s.skipReason === 'side_effect' ? 'skip-side-effect' : ''}>
                  {formatShortDate(s.date)} · {SLOT_LABELS[s.slot]} · <b>{s.med.drugName}</b> — {SKIP_REASON_LABELS[s.skipReason]}{s.note ? `: ${s.note}` : ''}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  )
}

export default PatientDetail
