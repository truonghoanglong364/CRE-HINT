// Cảnh báo sinh hiệu do server tính (theo ngưỡng của từng bệnh nhân); giao diện chỉ hiển thị.
export const hasAlertCode = (alerts, code) => Boolean(alerts?.some((a) => a.code === code))
export const isAbnormal = (alerts) => Boolean(alerts?.length)
export const alertMessages = (alerts) => (alerts || []).map((a) => a.message)
