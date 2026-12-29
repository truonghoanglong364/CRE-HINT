import { useEffect, useState } from 'react'
import { localToday } from '../date'
import { ChevronRightIcon } from './Icons'

// Lượt khám đã đăng ký gần nhất từ hôm nay trở đi; chưa có thì hiện ngày tái khám bác sĩ hẹn.
function NextAppointment({ user, onViewVisits, onViewBookVisit, showEmpty = false }) {
  const [next, setNext] = useState(null)

  useEffect(() => {
    fetch('/api/visits/mine', { headers: { Authorization: `Bearer ${user.token}` } })
      .then((response) => (response.ok ? response.json() : { visits: [] }))
      .then((data) => {
        const today = localToday()
        const visits = data.visits || []
        const booked = visits.filter((v) => v.status === 'registered' && v.visit_date >= today)
          .map((v) => ({ date: v.visit_date, title: v.reason, detail: [v.specialty, v.doctor_name && `BS. ${v.doctor_name}`].filter(Boolean).join(' · '), booked: true }))
        const followUps = visits.filter((v) => v.follow_up_at && v.follow_up_at >= today)
          .map((v) => ({ date: v.follow_up_at.slice(0, 10), title: 'Tái khám theo hẹn của bác sĩ', detail: 'Bạn chưa đăng ký lượt khám cho ngày này.', booked: false }))
        const byDate = (a, b) => a.date.localeCompare(b.date)
        setNext(booked.sort(byDate)[0] || followUps.sort(byDate)[0] || null)
      })
      .catch(() => setNext(null))
  }, [user.token])

  if (!next) {
    if (!showEmpty) return null
    return (
      <section className="feature-card" style={{ marginBottom: '24px' }}>
        <h2>Chưa có lịch khám sắp tới</h2>
        <p style={{ margin: '8px 0 16px', color: 'var(--slate-600)' }}>Bạn có thể đăng ký một lượt khám mới, hoặc chờ bác sĩ hẹn ngày tái khám.</p>
        <button className="primary-action" onClick={onViewBookVisit}>Đăng ký khám</button>
      </section>
    )
  }
  const [, month, day] = next.date.split('-')

  return (
    <section className="appointment-card">
      <div className="appointment-date">
        <strong>{day}</strong>
        <span>THÁNG {Number(month)}</span>
      </div>
      <div style={{ flex: 1 }}>
        <p className="small-label">Lịch khám tiếp theo</p>
        <h3>{next.title}</h3>
        <p>{next.detail}</p>
      </div>
      <button onClick={next.booked ? onViewVisits : onViewBookVisit} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
        <span>{next.booked ? 'Xem lượt khám' : 'Đăng ký khám'}</span>
        <ChevronRightIcon size={16} />
      </button>
    </section>
  )
}

export default NextAppointment
