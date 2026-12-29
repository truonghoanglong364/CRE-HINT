# Bảng truy vết yêu cầu

Mỗi yêu cầu nối tới API, bảng dữ liệu, kiểm thử và trạng thái thật. `TC-API-29` đọc bảng này khi chạy `npm test`: báo lỗi nếu một yêu cầu không có kiểm thử tự động, hoặc trỏ tới mã kiểm thử hay bảng không tồn tại.

| Mã | Ưu tiên | Yêu cầu | API | Bảng | Kiểm thử | Trạng thái |
|---|---|---|---|---|---|---|
| FR-1.1 | M | Liên kết hồ sơ, sinh mã BNxxxx | POST /api/register; GET /api/patients | users, patients | TC-API-02, TC-01 | Xong |
| FR-1.2 | M | Đặt lịch, tạo lượt khám | POST /api/visits; POST /api/visits/reception | visits | TC-API-06, TC-API-23, TC-02 | Xong |
| FR-1.3 | M | Tiếp nhận, đo sinh hiệu, cấp số | POST /api/visits/:id/check-in | visits, vitals | TC-API-06, TC-API-07, TC-API-12, TC-02 | Xong |
| FR-1.4 | M | Gọi khám, bắt đầu, vắng mặt | POST /api/visits/:id/call, /start, /absent | visits, notifications | TC-API-23, TC-03 | Xong |
| FR-1.5 | S | Tra cứu và xuất bệnh án | GET /api/patients; GET /api/patients/:userId/export | patients, visits, vitals | TC-API-05, TC-API-25, TC-API-26, TC-08 | Xong |
| FR-1.6 | S | Ngưỡng cảnh báo theo bệnh nhân, biểu đồ xu hướng (bổ sung từ khảo sát) | GET, PUT, DELETE /api/patients/:userId/alert-thresholds | alert_thresholds, vitals | TC-API-13, TC-API-14, TC-UNIT-04, TC-UNIT-05, TC-UNIT-06, TC-08 | Xong |
| FR-2.1 | M | Tiếp nhận gói dữ liệu viện mô phỏng | POST /api/visits/:id/mock-hospital-data | hospital_data | TC-API-09, TC-04 | Xong. Dữ liệu mô phỏng |
| FR-2.2 | M | Gắn dữ liệu với bệnh nhân và lượt khám | GET /api/visits/:id/clinical-support | hospital_data | TC-API-09, TC-04 | Xong |
| FR-2.3 | M | Kiểm tra thiếu, sai, trùng dữ liệu | POST /api/visits/:id/mock-hospital-data | hospital_data | TC-API-09, TC-04 | Một phần. Kết quả kiểm tra là giá trị cố định, vì chưa có nguồn HIS thật |
| FR-3.1 | M | Gợi ý chẩn đoán | POST /api/visits/:id/ai-support | ai_support | TC-API-09, TC-04 | Xong. Mô phỏng, văn bản cố định |
| FR-3.2 | M | Gợi ý cận lâm sàng | POST /api/visits/:id/ai-support | ai_support | TC-API-09, TC-04 | Xong. Mô phỏng, văn bản cố định |
| FR-3.3 | M | Gợi ý điều trị | POST /api/visits/:id/ai-support | ai_support | TC-API-09, TC-04 | Xong. Mô phỏng, văn bản cố định |
| FR-3.4 | M | Rà soát an toàn thuốc | POST /api/visits/:id/ai-support; POST /api/drug-interactions/check | ai_support, drug_interactions | TC-API-09, TC-04 | Xong. Mô phỏng; tra tương tác trên 20 cặp thuốc |
| FR-3.5 | M | Bác sĩ duyệt từng khối gợi ý | PUT /api/visits/:id/ai-review/:block; POST …/accept-all | ai_block_reviews | TC-API-09, TC-04 | Xong |
| FR-4.1 | M | Nhập kết luận, đơn thuốc | PUT /api/visits/:id/draft | visits, prescription_items | TC-API-08, TC-UNIT-01, TC-UNIT-02, TC-05 | Xong |
| FR-4.2 | M | Lưu nháp, lưu phiên bản | PUT /api/visits/:id/draft | visit_versions | TC-API-08, TC-API-24, TC-05 | Xong |
| FR-4.3 | M | Khôi phục phiên bản | POST /api/visits/:id/restore-version | visit_versions | TC-API-24, TC-05 | Xong |
| FR-4.4 | S | Áp dụng mẫu kết quả | GET /api/templates; POST /api/templates/:id/use | result_templates | TC-API-25 | Xong |
| FR-4.5 | M | Công bố kết quả (Privacy Gate) | POST /api/visits/:id/publish | visits, visit_versions, patient_medications, notifications | TC-API-08, TC-API-11, TC-API-16, TC-06 | Xong |
| FR-5.1 | M | Xem số thứ tự, số người phía trước | GET /api/visits/mine | visits | TC-API-23, TC-02 | Xong |
| FR-5.2 | M | Chỉ xem kết quả đã công bố | GET /api/visits/mine | visits, visit_versions | TC-API-08, TC-API-16, TC-06 | Xong |
| FR-5.3 | M | Bệnh nhân tự gửi sinh hiệu | GET /api/vitals | vitals | TC-API-05, TC-API-06, TC-07 | Thay đổi. Nhân viên y tế đo tại quầy thay cho bệnh nhân tự nhập (ADR-005) |
| FR-5.4 | S | Thông báo trong ứng dụng | GET /api/notifications; POST /api/notifications/:id/read | notifications | TC-API-23 | Xong. Chưa có thông báo đẩy ra điện thoại (B-16) |
| FR-5.5 | S | Theo dõi dùng thuốc | GET /api/medications/mine; POST /api/medications/:id/doses | patient_medications, medication_doses | TC-API-10, TC-UNIT-03 | Xong |
| FR-6.1 | M | Đăng ký, đăng nhập JWT | POST /api/register; POST /api/login; GET /api/me | users | TC-API-02, TC-API-03, TC-API-19, TC-API-21, TC-01 | Xong. Vai trò nội bộ cần mã mời |
| FR-6.2 | M | Phân quyền theo vai trò | allowRoles trên 50 API; 5 API cần đăng nhập; 3 API công khai | users | TC-API-04, TC-API-05, TC-API-20, TC-01 | Xong |
| FR-6.3 | S | Quản lý mẫu kết quả dùng chung | POST, PUT, DELETE /api/templates | result_templates | TC-API-25 | Xong |
