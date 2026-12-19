import { useEffect, useState } from 'react'
import { localToday } from '../date'
import {
  HeartIcon,
  FileTextIcon,
  PillIcon,
  CalendarIcon,
  ClockIcon,
  LogOutIcon,
  ScaleIcon,
  BloodPressureIcon,
  PulseIcon,
  OxygenIcon,
  AlertTriangleIcon,
  CheckCircleIcon,
  ChevronRightIcon
} from '../components/Icons'
import { SLOTS, SLOT_LABELS, fetchMyMedications, recordDose } from '../medication'

function PatientDashboard({
  user,
  onLogout,
  onViewHistory,
  onViewMedication,
  onViewAppointments,
  onViewVisits,
  onViewBookVisit,
  vitals,
  hasAlert,
}) {
  const hasVitals = vitals.weight != null

  const getInitials = (name) => {
    if (!name) return 'BN'
    const parts = name.trim().split(' ')
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  }

  // Symptoms tracking
  const activeSymptoms = []
  if (vitals.dyspnea) activeSymptoms.push('Khó thở khi gắng sức / nằm')
  if (vitals.edema) activeSymptoms.push('Phù 2 chi dưới')
  if (vitals.chestPain) activeSymptoms.push('Cảm giác đau tức ngực')

  return (
    <div className="dashboard-page">
      <aside className="sidebar">
        <div className="sidebar-logo">
          <span>
            <HeartIcon size={22} />
          </span>
          <div>
            <h2>CRE-HINT</h2>
          </div>
        </div>

        <nav>
          <button className="nav-item active">
            <HeartIcon size={18} />
            <span>Tổng quan sức khỏe</span>
          </button>
          <button className="nav-item" onClick={onViewHistory}>
            <FileTextIcon size={18} />
            <span>Lịch sử đo sinh hiệu</span>
          </button>
          <button className="nav-item" onClick={onViewMedication}>
            <PillIcon size={18} />
            <span>Đơn thuốc chỉ định</span>
          </button>
          <button className="nav-item" onClick={onViewAppointments}>
            <CalendarIcon size={18} />
            <span>Lịch hẹn tái khám</span>
          </button>
          <button className="nav-item" onClick={onViewVisits}>
            <ClockIcon size={18} />
            <span>Lượt khám & thông báo</span>
          </button>
        </nav>

        <button className="logout-button" onClick={onLogout}>
          <LogOutIcon size={16} />
          <span>Đăng xuất</span>
        </button>
      </aside>

      <main className="dashboard-main">
        <header className="dashboard-header">
          <div>
            <p className="welcome">Cổng thông tin bệnh nhân</p>
            <h1>Xin chào, {user?.fullName || 'Bệnh nhân'} 👋</h1>
            <p>Hệ thống theo dõi diễn tiến lâm sàng và sinh hiệu tim mạch hàng ngày.</p>
          </div>

          <div className="patient-avatar">
            {getInitials(user?.fullName)}
          </div>
        </header>

        {/* Dynamic Status Alert Banner */}
        <div className={hasAlert ? "status-banner alert-banner" : "status-banner"}>
          <div className={hasAlert ? "status-icon alert-icon" : "status-icon"}>
            {hasAlert ? <AlertTriangleIcon size={22} /> : <CheckCircleIcon size={22} />}
          </div>

          <div style={{ flex: 1 }}>
            <strong>
              {hasAlert
                ? "Phát hiện chỉ số / triệu chứng cần theo dõi sát"
                : hasVitals
                  ? "Tình trạng lâm sàng hiện tại ổn định"
                  : "Chưa có chỉ số sinh hiệu"}
            </strong>

            <p>
              {hasAlert
                ? "Một số chỉ số hoặc triệu chứng ghi nhận ở lần khám gần nhất nằm ngoài ngưỡng an toàn cho bệnh nhân suy tim. Bác sĩ chuyên khoa đã được gửi cảnh báo và đang rà soát."
                : hasVitals
                  ? "Các chỉ số cân nặng, huyết áp, nhịp tim và SpO₂ gần nhất đều nằm trong ngưỡng an toàn cho phép."
                  : "Sinh hiệu sẽ được nhân viên y tế đo và cập nhật khi bạn đến khám."}
            </p>

            {activeSymptoms.length > 0 && (
              <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
                {activeSymptoms.map((symptom, idx) => (
                  <span
                    key={idx}
                    style={{
                      fontSize: '12px',
                      fontWeight: '600',
                      color: 'var(--danger-700)',
                      background: 'var(--danger-100)',
                      padding: '3px 10px',
                      borderRadius: 'var(--radius-pill)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px'
                    }}
                  >
                    ⚠ Triệu chứng: {symptom}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        <QueueTicket user={user} onViewVisits={onViewVisits} />

        {/* Vitals Section */}
        <section>
          <div className="section-title">
            <div>
              <h2>Chỉ số đo gần nhất</h2>
              <p>
                {vitals.createdAt
                  ? `Đo tại cơ sở y tế lúc ${new Date(vitals.createdAt).toLocaleString('vi-VN')}`
                  : 'Chưa có dữ liệu sinh hiệu'}
              </p>
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button className="primary-action" onClick={onViewBookVisit} style={{ background: 'var(--slate-800)' }}>
                <CalendarIcon size={16} />
                <span>Đăng ký khám bệnh</span>
              </button>
            </div>
          </div>

          <div className="vital-grid">
            <VitalCard
              icon={<ScaleIcon size={22} />}
              title="Cân nặng theo dõi"
              value={vitals.weight != null ? vitals.weight : '--'}
              unit="kg"
              status={
                hasAlert && vitals.weight >= 68.8
                  ? "Tăng cân (Cảnh báo)"
                  : hasVitals
                    ? "Trong ngưỡng"
                    : "Chưa ghi nhận"
              }
              isAlert={hasAlert && vitals.weight >= 68.8}
            />

            <VitalCard
              icon={<BloodPressureIcon size={22} />}
              title="Huyết áp đo (HA)"
              value={vitals.systolic != null ? `${vitals.systolic}/${vitals.diastolic}` : '--'}
              unit="mmHg"
              status={
                hasAlert && (vitals.systolic >= 160 || vitals.diastolic >= 100)
                  ? "Tăng huyết áp"
                  : hasVitals
                    ? "Bình thường"
                    : "Chưa ghi nhận"
              }
              isAlert={hasAlert && (vitals.systolic >= 160 || vitals.diastolic >= 100)}
            />

            <VitalCard
              icon={<PulseIcon size={22} />}
              title="Nhịp tim khi nghỉ"
              value={vitals.heartRate != null ? vitals.heartRate : '--'}
              unit="bpm"
              status={
                hasAlert && vitals.heartRate >= 100
                  ? "Nhịp nhanh"
                  : hasVitals
                    ? "Ổn định"
                    : "Chưa ghi nhận"
              }
              isAlert={hasAlert && vitals.heartRate >= 100}
            />

            <VitalCard
              icon={<OxygenIcon size={22} />}
              title="Độ bão hòa oxy (SpO₂)"
              value={vitals.spo2 != null ? vitals.spo2 : '--'}
              unit="%"
              status={
                hasAlert && vitals.spo2 <= 93
                  ? "Giảm oxy máu"
                  : hasVitals
                    ? "Tốt (≥ 95%)"
                    : "Chưa ghi nhận"
              }
              isAlert={hasAlert && vitals.spo2 <= 93}
            />
          </div>
        </section>

        {/* Secondary Panels (Trend & Medication) */}
        <div className="dashboard-columns">
          <section className="dashboard-box">
            <div className="box-heading">
              <div>
                <h2>Diễn tiến cân nặng 7 ngày</h2>
                <span>Theo dõi tích dịch và đáp ứng thuốc lợi tiểu</span>
              </div>
              <span style={{ fontSize: '12px', fontWeight: 'bold', color: 'var(--primary)' }}>Mục tiêu: ≤ 68.5 kg</span>
            </div>

            <div className="fake-chart">
              <div style={{ height: '42%' }} title="Thứ 2: 67.2 kg"></div>
              <div style={{ height: '48%' }} title="Thứ 3: 67.5 kg"></div>
              <div style={{ height: '45%' }} title="Thứ 4: 67.3 kg"></div>
              <div style={{ height: '55%' }} title="Thứ 5: 67.8 kg"></div>
              <div style={{ height: '52%' }} title="Thứ 6: 67.6 kg"></div>
              <div style={{ height: '61%' }} title="Thứ 7: 68.2 kg"></div>
              <div style={{ height: '58%' }} title="Chủ nhật: 68.0 kg"></div>
            </div>

            <div className="chart-labels">
              <span>T2</span>
              <span>T3</span>
              <span>T4</span>
              <span>T5</span>
              <span>T6</span>
              <span>T7</span>
              <span>CN</span>
            </div>
          </section>

          <TodayMedications user={user} onViewMedication={onViewMedication} />
        </div>

        {/* Appointment Card */}
        <section className="appointment-card">
          <div className="appointment-date">
            <strong>15</strong>
            <span>THÁNG 10</span>
          </div>

          <div style={{ flex: 1 }}>
            <p className="small-label">Lịch tái khám tim mạch tiếp theo</p>
            <h3>Tái khám chuyên khoa & Đánh giá phân suất tống máu (EF)</h3>
            <p>08:30 · Phòng khám Tim mạch 01 · BS. Nguyễn Minh Tuấn</p>
          </div>

          <button onClick={onViewAppointments} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span>Xem chi tiết lịch khám</span>
            <ChevronRightIcon size={16} />
          </button>
        </section>
      </main>
    </div>
  )
}

const ACTIVE_STATUSES = ['registered', 'waiting', 'called', 'in_progress']

const TICKET_STATUS = {
  registered: { label: 'Chờ tiếp nhận tại quầy', hint: 'Vui lòng đến quầy tiếp đón để đo sinh hiệu và nhận số thứ tự.' },
  waiting: { label: 'Đang xếp hàng', hint: 'Vui lòng ngồi chờ, hệ thống sẽ báo khi đến lượt bạn.' },
  called: { label: 'Đến lượt bạn', hint: 'Mời bạn vào phòng khám ngay.' },
  in_progress: { label: 'Bác sĩ đang khám', hint: 'Bạn đang trong phòng khám.' },
}

function QueueTicket({ user, onViewVisits }) {
  const [visit, setVisit] = useState(null)

  useEffect(() => {
    const load = async () => {
      try {
        const response = await fetch('/api/visits/mine', { headers: { Authorization: `Bearer ${user.token}` } })
        const data = await response.json()
        const today = localToday()
        const active = (data.visits || [])
          .filter((v) => ACTIVE_STATUSES.includes(v.status) && v.visit_date <= today)
          .sort((a, b) => ACTIVE_STATUSES.indexOf(b.status) - ACTIVE_STATUSES.indexOf(a.status))
        setVisit(active[0] || null)
      } catch {
        setVisit(null)
      }
    }
    load()
    const timer = setInterval(load, 15000)
    return () => clearInterval(timer)
  }, [user.token])

  if (!visit) return null

  const status = TICKET_STATUS[visit.status]
  const hasNumber = visit.queue_number != null

  return (
    <section className={`queue-ticket ticket-${visit.status}`}>
      <div className="queue-ticket-number">
        <span>Số thứ tự</span>
        <strong>{hasNumber ? `#${visit.queue_number}` : '—'}</strong>
      </div>

      <div className="queue-ticket-body">
        <span className="queue-ticket-status">● {status.label}</span>
        <h3>
          {visit.status === 'waiting' && visit.peopleAhead != null
            ? (visit.peopleAhead === 0 ? 'Bạn là người tiếp theo' : `Còn ${visit.peopleAhead} người phía trước bạn`)
            : status.hint}
        </h3>
        <p>
          {visit.specialty}
          {visit.room && ` · ${visit.room}`}
          {visit.doctor_name && ` · BS. ${visit.doctor_name}`}
          {` · Ngày ${new Date(visit.visit_date).toLocaleDateString('vi-VN')}`}
        </p>
        {visit.status === 'waiting' && <small>{status.hint}</small>}
      </div>

      <button className="queue-ticket-link" onClick={onViewVisits}>
        <span>Chi tiết lượt khám</span>
        <ChevronRightIcon size={16} />
      </button>
    </section>
  )
}

function VitalCard({ icon, title, value, unit, status, isAlert }) {
  return (
    <div className={`vital-card ${isAlert ? 'vital-card-alert' : ''}`}>
      <div className="vital-top">
        <span className="vital-icon">{icon}</span>
        <span className={isAlert ? "alert-badge" : "normal-badge"}>
          ● {status}
        </span>
      </div>

      <p>{title}</p>

      <div className="vital-value-row">
        <strong>{value}</strong>
        <span className="unit">{unit}</span>
      </div>
    </div>
  )
}

// Tapping a dose marks it taken (or undoes it). Skipping with a reason is done on the medication page.
function TodayMedications({ user, onViewMedication }) {
  const [report, setReport] = useState(null)
  const [savingKey, setSavingKey] = useState(null)

  useEffect(() => {
    fetchMyMedications(user.token).then(setReport).catch(() => setReport(null))
  }, [user.token])

  const toggle = async (dose) => {
    if (dose.status === 'skipped') return onViewMedication()
    const key = `${dose.medicationId}-${dose.slot}`
    setSavingKey(key)
    try {
      setReport(await recordDose(user.token, dose.medicationId, { slot: dose.slot, status: dose.status === 'taken' ? 'pending' : 'taken' }))
    } catch {
      // The medication page shows the detailed error; keep the dashboard quiet.
    } finally {
      setSavingKey(null)
    }
  }

  const schedule = report?.todaySchedule || []
  const taken = schedule.filter((d) => d.status === 'taken').length

  return (
    <section className="dashboard-box">
      <div className="box-heading">
        <div>
          <h2>Lịch uống thuốc hôm nay</h2>
          <span>{schedule.length ? `Đã uống ${taken}/${schedule.length} liều` : 'Chưa có đơn thuốc đang dùng'}</span>
        </div>
        <button
          onClick={onViewMedication}
          style={{ background: 'none', border: 'none', color: 'var(--primary)', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}
        >
          Chi tiết →
        </button>
      </div>

      {schedule.length === 0 && (
        <p style={{ fontSize: '13px', color: 'var(--slate-500)', margin: '8px 0 0' }}>
          Đơn thuốc sẽ tự cập nhật sau khi bác sĩ công bố kết quả khám.
        </p>
      )}

      {schedule.map((dose) => {
        const done = dose.status === 'taken'
        const skipped = dose.status === 'skipped'
        const key = `${dose.medicationId}-${dose.slot}`
        return (
          <div
            key={key}
            className="medication"
            onClick={() => savingKey !== key && toggle(dose)}
            style={{ cursor: 'pointer', opacity: savingKey === key ? 0.6 : 1 }}
            title={skipped ? 'Đã bỏ liều – xem chi tiết' : done ? 'Bấm để hoàn tác' : 'Bấm để đánh dấu đã uống'}
          >
            <div className={done ? 'medicine-check done' : 'medicine-check'}>
              {done ? '✓' : skipped ? '✕' : ''}
            </div>
            <div style={{ flex: 1 }}>
              <strong style={{ textDecoration: done ? 'line-through' : 'none', color: done ? 'var(--slate-400)' : 'var(--slate-800)' }}>
                {dose.drugName} {dose.dose}
              </strong>
              <p>{SLOT_LABELS[dose.slot]} · {SLOTS.find((s) => s.key === dose.slot)?.time}{dose.instructions ? ` · ${dose.instructions}` : ''}</p>
            </div>
            <span className={done ? 'taken' : 'pending'}>
              {done ? 'Đã uống' : skipped ? 'Đã bỏ' : 'Chưa uống'}
            </span>
          </div>
        )
      })}
    </section>
  )
}

export default PatientDashboard
