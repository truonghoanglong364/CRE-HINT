// Ngày hôm nay dạng YYYY-MM-DD theo giờ của máy người dùng.
// Không dùng toISOString(): hàm đó trả ngày theo UTC, nên từ 0h đến 7h sáng giờ Việt Nam sẽ ra ngày hôm qua.
export function localToday() {
  const now = new Date()
  const pad = (n) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}
