# CRE-HINT — Quản lý bệnh nhân suy tim ngoại trú

CRE-HINT hỗ trợ phòng khám tim mạch theo dõi bệnh nhân suy tim giữa các lần khám: bệnh nhân đặt lịch và theo dõi hàng đợi, nhân viên y tế tiếp nhận và đo sinh hiệu, bác sĩ khám, xem gợi ý AI-CDSS **mô phỏng**, lưu nháp có phiên bản và chỉ công bố kết quả khi đã xác nhận (Privacy Gate). Bệnh nhân nhận đơn thuốc điện tử và ghi nhận việc dùng thuốc hằng ngày.

> Toàn bộ dữ liệu trong repo và bản demo là dữ liệu mẫu (synthetic), không có dữ liệu bệnh nhân thật. Phần AI-CDSS là luật cố định để trình diễn, không phải mô hình học máy, không dùng cho quyết định lâm sàng thật. Bác sĩ luôn là người quyết định cuối cùng.

- Bản demo trực tuyến: https://cre-hint.onrender.com (gói miễn phí của Render, lần mở đầu có thể mất khoảng 1 phút để khởi động)
- Sơ đồ hệ thống (mỗi sơ đồ một tab, mở không cần đăng nhập): [draw.io](https://viewer.diagrams.net/?tags=%7B%7D&lightbox=1&nav=1&edit=_blank#Uhttps%3A%2F%2Fraw.githubusercontent.com%2Ftruonghoanglong364%2FCRE-HINT%2Fmain%2Fdocs%2FCRE-HINT_so-do.drawio) · tệp gốc `docs/CRE-HINT_so-do.drawio`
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
  server.js        58 endpoint REST (/api/...), kiểm tra vai trò ở server
  alerts.js        ngưỡng cảnh báo sinh hiệu theo từng bệnh nhân
  medications.js   đơn thuốc, lịch uống, tỉ lệ tuân thủ
  http.js          định dạng lỗi thống nhất, số liệu vận hành, giới hạn đăng nhập sai
  database.js      lược đồ 19 bảng + migration tự chạy khi khởi động + index
  seed.js          dữ liệu demo synthetic
  test/            kiểm thử tự động
  scripts/         benchmark, sinh lại schema.sql
docs/
  openapi.yaml     đặc tả OpenAPI 3.0 cho 58 endpoint
  schema.sql       lược đồ CSDL sinh từ database.js
  CRE-HINT_so-do.drawio   toàn bộ sơ đồ
frontend/src/
  App.jsx          điều hướng theo vai trò
  pages/           màn hình bệnh nhân, nhân viên y tế, bác sĩ
scripts/
  dev.js           chạy backend + Vite cùng lúc
  ui-walkthrough.js  đi hết luồng chính trên trình duyệt và chụp ảnh giao diện
```

## Cài đặt và chạy cục bộ (khoảng 5 phút)

Yêu cầu: Node.js 20 trở lên, npm, git.

```bash
git clone https://github.com/truonghoanglong364/CRE-HINT.git
cd CRE-HINT
npm run demo
```

Một lệnh `npm run demo` cài phụ thuộc, build giao diện, tạo CSDL SQLite với dữ liệu mẫu, **in mật khẩu demo ra màn hình** rồi chạy hệ thống tại **http://localhost:3000**. Muốn tự chọn mật khẩu thì đặt `SEED_PASSWORD=...` trước lệnh. Những lần sau chỉ cần `npm start`.

> `npm run demo` và `npm run seed` xoá dữ liệu khám cũ trong CSDL đang cấu hình rồi nạp lại dữ liệu mẫu. Không chạy khi `backend/.env` trỏ tới CSDL thật.

Khi phát triển, chạy `npm run dev` để có Vite tự tải lại tại http://localhost:5173 (backend vẫn ở cổng 3000).

Không cần file `.env` khi chạy cục bộ: thiếu `TURSO_DATABASE_URL` thì dùng SQLite file `backend/cre_hint.db`. Các biến môi trường được mô tả trong `.env.example`. Khi chạy production bắt buộc đặt `JWT_SECRET` (server sẽ dừng nếu thiếu); đặt `STAFF_INVITE_CODE` nếu muốn cho nhân viên tự đăng ký tài khoản.

### Tài khoản mẫu sau khi seed

| Vai trò | Đăng nhập bằng |
|---|---|
| Bác sĩ | `doctor@demo.vn` |
| Nhân viên y tế (tiếp nhận) | `reception@demo.vn` |
| Bệnh nhân | mã bệnh nhân, ví dụ `BN0001`; `BN0009` là bệnh nhân trống để đi hết luồng từ đầu |

Mật khẩu chung của các tài khoản mẫu là giá trị `SEED_PASSWORD` lúc chạy seed (không đặt thì seed tự sinh và in ra màn hình). Mã nguồn không chứa mật khẩu cố định. Không dùng các tài khoản này cho dữ liệu thật.

## Kiểm thử

```bash
npm test                      # một lệnh: 31 ca (25 API tích hợp + 6 đơn vị), CSDL tạm, không cần mạng
```

Các lệnh khác:

```bash
npm run test:coverage         # kèm độ phủ dòng/nhánh/hàm
npm run bench --prefix backend   # đo truy vấn hàng đợi trên 20.000 lượt khám giả lập
SEED_PASSWORD=... node backend/scripts/bench-api.js 200   # p50/p95 của các API đọc chính (tự khởi động server, dùng cùng mật khẩu lúc seed)
SEED_PASSWORD=... node scripts/ui-walkthrough.js <thư mục ảnh>   # 8 kịch bản giao diện, cần gói playwright
npm run lint --prefix frontend && npm run build
```

CI (`.github/workflows/ci.yml`) chạy test kèm độ phủ, lint, build và `npm audit` trên mỗi pull request và mỗi lần đẩy lên `main`.

**Theo dõi vận hành:** `GET /api/health` trả trạng thái CSDL, phiên bản, commit đang chạy, số yêu cầu, số lỗi 5xx và p50/p95 của tối đa 1.000 yêu cầu gần nhất.

## Bốn kịch bản chính để tái hiện

1. **Tiếp nhận và hàng đợi**: đăng nhập `reception@demo.vn` → chọn lượt khám trạng thái "Đã đăng ký" → nhập sinh hiệu, chọn bác sĩ → hệ thống cấp số thứ tự và chuyển sang "Đang chờ"; bệnh nhân thấy số và số người phía trước.
2. **Khám, AI-CDSS mô phỏng, Privacy Gate**: đăng nhập `doctor@demo.vn` → hàng đợi → gọi bệnh nhân → mở hỗ trợ chuyên môn → tiếp nhận dữ liệu HIS/EMR mô phỏng → chạy gợi ý → chấp nhận/sửa/từ chối từng khối (từ chối bắt buộc ghi lý do) → lưu nháp (bệnh nhân chưa thấy) → công bố (bệnh nhân thấy kết quả và đơn thuốc).
3. **Dùng thuốc**: đăng nhập bằng mã bệnh nhân đã có đơn → mục Thuốc → đánh dấu đã uống hoặc bỏ liều (bắt buộc chọn lý do) → bác sĩ thấy tỉ lệ tuân thủ và cảnh báo trong danh sách bệnh nhân.
4. **Ngưỡng cảnh báo riêng**: đăng nhập `doctor@demo.vn` → Hồ sơ bệnh nhân → BN0001 → đổi "Tăng cân từ" thành 1 kg trong 7 ngày → Lưu ngưỡng → cảnh báo tăng cân xuất hiện ở hồ sơ, danh sách và trang cảnh báo.

## Giới hạn đã biết

- Chưa có phân trang cho danh sách bệnh nhân và lịch hẹn.
- Giới hạn đăng nhập sai (10 lần/15 phút) và số liệu trong `/api/health` nằm trong bộ nhớ của tiến trình: mất khi khởi động lại, chưa dùng chung giữa nhiều máy.
- Token đăng nhập lưu ở `localStorage` và không thu hồi được trước khi hết hạn 12 giờ.
- Ngưỡng cảnh báo mặc định là giá trị trình diễn, chưa được bác sĩ thẩm định.
- Bác sĩ có thể thao tác trên mọi lượt khám, chưa giới hạn theo bác sĩ phụ trách.
- AI-CDSS là luật cố định, chưa có mô hình hay kiểm định lâm sàng.
- Sao lưu dựa vào Turso (point-in-time restore của nhà cung cấp); chưa có quy trình khôi phục tự động được kiểm thử.

## Nhóm

Nhóm N12 (3 thành viên), học phần Kỹ thuật phần mềm ứng dụng. Bảng phân công nằm trong thư mục nộp bài của nhóm.
