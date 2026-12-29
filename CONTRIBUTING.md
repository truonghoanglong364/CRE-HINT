# Hướng dẫn đóng góp

1. Tạo nhánh từ `main`, đặt tên theo việc: `feat/...`, `fix/...`, `docs/...`.
2. Chạy `npm run demo` một lần, sau đó `npm run dev` khi viết mã.
3. Sửa hành vi của API thì sửa luôn `docs/openapi.yaml`; thêm yêu cầu thì thêm dòng vào `docs/traceability.md`. `npm test` báo lỗi khi hai tệp này lệch với mã.
4. Đổi lược đồ CSDL thì sinh lại `docs/schema.sql`: `cd backend && node scripts/dump-schema.js > ../docs/schema.sql`.
5. Trước khi mở pull request: `npm test`, `npm run lint --prefix frontend`, `npm run build`.
6. Commit ngắn, nói rõ thay đổi gì; dùng AI để viết mã thì ghi dòng `Co-Authored-By`.
7. Gộp vào `main` khi CI xanh. `main` tự triển khai lên Render.

Không đưa lên repo: `.env`, khoá, mật khẩu, tệp `*.db`, thư mục `backups/`, dữ liệu bệnh nhân thật.
