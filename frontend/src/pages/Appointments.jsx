import { ArrowLeftIcon } from '../components/Icons'
import NextAppointment from '../components/NextAppointment'

function Appointments({ user, onBack, onViewVisits, onViewBookVisit }) {
  return (
    <div className="appointments-page">
      <div className="appointments-container">
        <button className="back-button" onClick={onBack}>
          <ArrowLeftIcon size={16} />
          <span>Quay lại trang tổng quan</span>
        </button>

        <div className="appointments-header">
          <div>
            <h1>Lịch tái khám chuyên khoa</h1>
            <p>Lịch khám đã đăng ký hoặc ngày tái khám bác sĩ hẹn, kèm hướng dẫn chuẩn bị.</p>
          </div>
        </div>

        <NextAppointment user={user} onViewVisits={onViewVisits} onViewBookVisit={onViewBookVisit} showEmpty />

        {/* Preparation Guidelines */}
        <section className="feature-card">
          <div className="section-title">
            <div>
              <h2>Hướng dẫn chuẩn bị trước khi đến khám</h2>
              <p>Các điều cần lưu ý để buổi khám đạt kết quả tốt nhất.</p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>
            <div style={{ padding: '16px', background: 'var(--slate-50)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--slate-200)' }}>
              <strong style={{ display: 'block', fontSize: '14px', color: 'var(--slate-900)', marginBottom: '4px' }}>
                1. Mang theo thuốc đang dùng
              </strong>
              <p style={{ fontSize: '13px', color: 'var(--slate-600)', margin: 0 }}>
                Mang toàn bộ vỏ hộp hoặc đơn thuốc hiện tại để bác sĩ đối chiếu và đánh giá tương tác thuốc.
              </p>
            </div>

            <div style={{ padding: '16px', background: 'var(--slate-50)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--slate-200)' }}>
              <strong style={{ display: 'block', fontSize: '14px', color: 'var(--slate-900)', marginBottom: '4px' }}>
                2. Nhịn ăn sáng nếu có xét nghiệm máu
              </strong>
              <p style={{ fontSize: '13px', color: 'var(--slate-600)', margin: 0 }}>
                Nếu có chỉ định xét nghiệm sinh hóa, điện giải hoặc BNP, vui lòng nhịn ăn sáng (được uống nước lọc).
              </p>
            </div>

            <div style={{ padding: '16px', background: 'var(--slate-50)', borderRadius: 'var(--radius-lg)', border: '1px solid var(--slate-200)' }}>
              <strong style={{ display: 'block', fontSize: '14px', color: 'var(--slate-900)', marginBottom: '4px' }}>
                3. Ghi lại các triệu chứng bất thường
              </strong>
              <p style={{ fontSize: '13px', color: 'var(--slate-600)', margin: 0 }}>
                Ghi nhận lại các đợt mệt, khó thở hoặc số lần tăng cân đột ngột trong tuần qua để báo bác sĩ.
              </p>
            </div>
          </div>
        </section>
      </div>
    </div>
  )
}

export default Appointments
