# Nhật ký phiên bản

## 1.1.0 (29/12/2026)

**Thêm**
- Ngưỡng cảnh báo riêng cho từng bệnh nhân và biểu đồ xu hướng sinh hiệu (từ khảo sát 13 nhân viên y tế).
- Bệnh nhân xem lịch tái khám sắp tới lấy từ kết quả đã công bố.
- `docker compose up`, `npm run demo`, `npm run backup`, `npm run restore`.
- Phân trang `GET /api/patients?limit=&offset=`; mã `X-Request-Id` và log JSON cho mỗi yêu cầu.
- CI chạy 8 kịch bản giao diện và dựng thử Docker; `docs/traceability.md` được kiểm tự động.
- Bộ 25 sơ đồ `docs/CRE-HINT_so-do.drawio`.

**Đổi**
- Mọi lỗi API có dạng `{ code, message }`.
- Tự đăng ký tài khoản bác sĩ, nhân viên y tế cần mã mời `STAFF_INVITE_CODE`.
- Đăng nhập sai 10 lần trong 15 phút thì bị chặn tạm thời.
- `GET /api/health` trả phiên bản, trạng thái CSDL, số yêu cầu, lỗi và p50/p95.

**Sửa**
- BUG-05: soạn lại sau công bố không còn làm bệnh nhân mất kết quả.
- BUG-06: trang Lịch làm việc tải được.
- BUG-07: giờ hiển thị đúng múi giờ Việt Nam.

## 1.0 (19/12/2026)

- Bản nộp cuối kỳ: luồng khám đầy đủ cho 3 vai trò, AI-CDSS mô phỏng, Privacy Gate, theo dõi dùng thuốc, 15 kiểm thử, CI, OpenAPI.
