# CRE-HINT — Quản lý bệnh nhân suy tim ngoại trú

CRE-HINT hỗ trợ phòng khám tim mạch theo dõi bệnh nhân suy tim giữa các lần khám: bệnh nhân đặt lịch và theo dõi hàng đợi, nhân viên y tế tiếp nhận và đo sinh hiệu, bác sĩ khám, xem gợi ý AI-CDSS **mô phỏng**, lưu nháp có phiên bản và chỉ công bố kết quả khi đã xác nhận (Privacy Gate). Bệnh nhân nhận đơn thuốc điện tử và ghi nhận việc dùng thuốc hằng ngày.

> Toàn bộ dữ liệu trong repo và bản demo là dữ liệu mẫu (synthetic), không có dữ liệu bệnh nhân thật. Phần AI-CDSS là luật cố định để trình diễn, không phải mô hình học máy, không dùng cho quyết định lâm sàng thật. Bác sĩ luôn là người quyết định cuối cùng.

- Bản demo trực tuyến: https://cre-hint.onrender.com (gói miễn phí của Render, lần mở đầu có thể mất khoảng 1 phút để khởi động)
- Tài liệu nộp bài cuối kỳ (SRS, RTM, ERD, OpenAPI, báo cáo kiểm thử): thư mục `submissions/suy_tim_173820_n12/` trong repo `fossbk-spec/ktpmud-project`

## Công nghệ

| Lớp | Công nghệ |
|---|---|
| Frontend | React 19, Vite 8, oxlint |
| Backend | Node.js ≥ 20, Express 5, JWT (jsonwebtoken), bcryptjs |
| CSDL | SQLite qua `@libsql/client`; production dùng Turso (libSQL) |
| Triển khai | Render (`render.yaml`), backend phục vụ luôn bản build frontend |
| Kiểm thử / CI | `node:test` (API tích hợp + đơn vị), GitHub Actions (`.github/workflows/ci.yml`) |

```
backend/
  server.js        55 endpoint REST (/api/...)
  database.js      lược đồ 18 bảng + migration tự chạy khi khởi động + index
  medications.js   đơn thuốc, lịch uống, tỉ lệ tuân thủ
  seed.js          dữ liệu demo synthetic
  test/            kiểm thử tự động
  scripts/         benchmark truy vấn hàng đợi
docs/
  openapi.yaml     đặc tả OpenAPI 3.0 cho 55 endpoint
  schema.sql       lược đồ CSDL sinh từ database.js
frontend/src/
  App.jsx          điều hướng theo vai trò
  pages/           màn hình bệnh nhân, nhân viên y tế, bác sĩ
```

## Cài đặt và chạy cục bộ (khoảng 5 phút)

Yêu cầu: Node.js 20 trở lên, npm, git.

```bash
git clone https://github.com/truonghoanglong364/CRE-HINT.git
cd CRE-HINT
npm run install:all          # cài backend + frontend

cd backend
npm run seed                 # tạo backend/cre_hint.db với dữ liệu mẫu, in ra mật khẩu demo
                             # (đặt SEED_PASSWORD=... trước lệnh nếu muốn tự chọn mật khẩu)
npm start                    # API tại http://localhost:3000

# terminal thứ hai
cd frontend
npm run dev                  # giao diện tại http://localhost:5173 (proxy /api -> :3000)
```

Không cần file `.env` khi chạy cục bộ: thiếu `TURSO_DATABASE_URL` thì dùng SQLite file `backend/cre_hint.db`. Các biến môi trường được mô tả trong `.env.example`. Khi chạy production bắt buộc đặt `JWT_SECRET` (server sẽ dừng nếu thiếu).

Chạy giống production (một cổng):

```bash
npm run build && npm start   # mở http://localhost:3000
```

### Tài khoản mẫu sau khi seed

| Vai trò | Đăng nhập bằng |
|---|---|
| Bác sĩ | `doctor@demo.vn` |
| Nhân viên y tế (tiếp nhận) | `reception@demo.vn` |
| Bệnh nhân | mã bệnh nhân, ví dụ `BN0001`; `BN0009` là bệnh nhân trống để đi hết luồng từ đầu |

Mật khẩu chung của các tài khoản mẫu là giá trị `SEED_PASSWORD` lúc chạy seed (không đặt thì seed tự sinh và in ra màn hình). Mã nguồn không chứa mật khẩu cố định. Không dùng các tài khoản này cho dữ liệu thật.

## Kiểm thử

```bash
cd backend && npm test        # 14 ca: 11 API tích hợp + 3 đơn vị, CSDL tạm, không cần mạng
cd backend && npm run test:coverage   # kèm báo cáo độ phủ dòng/nhánh
cd backend && npm run bench   # đo truy vấn hàng đợi trên 20.000 lượt khám giả lập
SEED_PASSWORD=... node scripts/bench-api.js 200   # p50/p95 của 4 API đọc chính (sau khi seed cùng mật khẩu)
cd frontend && npm run lint && npm run build
```

CI chạy cùng các lệnh này trên mỗi pull request.

## Ba kịch bản chính để tái hiện

1. **Tiếp nhận và hàng đợi**: đăng nhập `reception@demo.vn` → chọn lượt khám trạng thái "Đã đăng ký" → nhập sinh hiệu, chọn bác sĩ → hệ thống cấp số thứ tự và chuyển sang "Đang chờ"; bệnh nhân thấy số và số người phía trước.
2. **Khám, AI-CDSS mô phỏng, Privacy Gate**: đăng nhập `doctor@demo.vn` → hàng đợi → gọi bệnh nhân → mở hỗ trợ chuyên môn → tiếp nhận dữ liệu HIS/EMR mô phỏng → chạy gợi ý → chấp nhận/sửa/từ chối từng khối (từ chối bắt buộc ghi lý do) → lưu nháp (bệnh nhân chưa thấy) → công bố (bệnh nhân thấy kết quả và đơn thuốc).
3. **Dùng thuốc**: đăng nhập bằng mã bệnh nhân đã có đơn → mục Thuốc → đánh dấu đã uống hoặc bỏ liều (bắt buộc chọn lý do) → bác sĩ thấy tỉ lệ tuân thủ và cảnh báo trong danh sách bệnh nhân.

## Giới hạn đã biết

- Ai cũng có thể tự đăng ký tài khoản vai trò bác sĩ hoặc nhân viên y tế qua `/api/register` (chấp nhận cho bản demo, cần khoá lại trước khi dùng thật).
- Chưa có phân trang cho danh sách bệnh nhân và lịch hẹn; chưa có rate limit cho đăng nhập.
- Bác sĩ có thể thao tác trên mọi lượt khám, chưa giới hạn theo bác sĩ phụ trách.
- AI-CDSS là luật cố định, chưa có mô hình hay kiểm định lâm sàng.
- Sao lưu dựa vào Turso (point-in-time restore của nhà cung cấp); chưa có quy trình khôi phục tự động được kiểm thử.

## Nhóm

Nhóm N12 (3 thành viên), học phần Kỹ thuật phần mềm ứng dụng. Bảng phân công nằm trong thư mục nộp bài của nhóm.
