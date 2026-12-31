# PROCESS: Invera, vòng làm lại

- **Giai đoạn hiện tại:** 1. Khám phá
- **Việc kế tiếp:** xong Pha 1 (nền móng), rồi dựng phép thử 2A; chủ dự án nói chuyện với khoảng 5 người dùng (2B)
- **Công cụ đi kèm:** Superpowers có, ECC có (31/12/2026)
- **Cập nhật lần cuối:** 31/12/2026

## Các giai đoạn

Trạng thái: `chưa bắt đầu`, `đang làm`, `GO`, `NO-GO`, `MIỄN`. GO phải có bằng chứng. MIỄN phải ghi ai quyết và rủi ro nhận.

| # | Giai đoạn | Trạng thái | Bằng chứng hoặc rủi ro đã nhận | Ngày |
|---|---|---|---|---|
| 1 | Khám phá (dừng hẳn) | NO-GO | Xem cổng 1 | 31/12/2026 |
| 2 | Yêu cầu | chưa bắt đầu | | |
| 3 | UX/UI (dừng hẳn) | chưa bắt đầu | Xem cổng 3 | |
| 4 | Kiến trúc | chưa bắt đầu | | |
| 5 | Nền móng | NO-GO | Xem cổng 5; Pha 1 đang làm | 31/12/2026 |
| 6 | Xây dựng | chưa bắt đầu | | |
| 7 | Kiểm thử (dừng hẳn) | chưa bắt đầu | | |
| 8 | Sẵn sàng vận hành (dừng hẳn) | chưa bắt đầu | | |
| 9 | Phát hành | chưa bắt đầu | | |
| 10 | Giám sát, sự cố | chưa bắt đầu | | |
| 11 | Bảo trì, ngừng dịch vụ | chưa bắt đầu | | |

Bảng này tính cho vòng làm lại. Bản hiện tại vẫn chạy ở `https://invera.pp.ua`.

Cổng đóng không cản Pha 0, Pha 1 và Pha 2, vì đó là sửa lỗi, nền móng và phép thử. Nó cản việc xây tính năng mới ở Pha 3 và Pha 4.

### Cổng 1 (khám phá): NO-GO

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| Người thật cho thấy vấn đề có thật | Chưa có cuộc trò chuyện nào được ghi lại; "400+ người dùng" chưa đối chiếu; log từ 16/8 có 10 lần đăng nhập, 0 phiên | THIẾU |
| Giả định rủi ro nhất đã thử theo ngưỡng đặt trước | Nhận dạng trong trình duyệt cho tiếng Việt trộn Anh: chưa đo | THIẾU |

Việc chặn: 2A (khoảng 3 ngày), 2B (5 cuộc trò chuyện).

### Cổng 3 (giao diện): chưa bắt đầu

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| 4 trên 5 người thật tự làm xong việc chính trên nguyên mẫu | Chưa có nguyên mẫu | THIẾU |

Việc chặn: 2C.

### Cổng 5 (nền móng): NO-GO

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| CI chặn được thay đổi hỏng | CI có test, kiểm kiểu, build và quét bí mật; quét lỗ hổng thư viện mới chỉ cảnh báo. Chưa thử chặn một thay đổi hỏng trên GitHub | THIẾU |
| Không có bí mật trong Git | Lịch sử 86 commit chỉ có một hằng mật khẩu test | OK |

## Pha 0 (sửa gấp)

| Việc | Trạng thái | Bằng chứng |
|---|---|---|
| 0.1 Khôi phục trang | Xong | `https://invera.pp.ua/` trả 200 |
| 0.2 Sao lưu trước khi sửa | Xong | Đã kiểm danh sách file trong bản sao lưu; chưa khôi phục thử |
| 0.3 Sửa đường dẫn dịch vụ | Xong | Sau khi khởi động lại, `/healthz` trả 200 |
| 0.5 Gỡ số liệu ngẫu nhiên ở trang quản trị | Xong | Test `test_admin_stats_reports_active_users_from_database` |
| 0.6 Timeout, giới hạn tần suất và độ dài cho phần giọng nói | Xong | 8 test mới. Các ngưỡng là điểm khởi đầu, chưa đo |
| 0.7 Commit phần đang chạy trên production | Xong | Nhánh `wip/admin-2026-12`, CI xanh; chưa merge vào `main` |
| 0.8 Đóng tên miền phụ của dịch vụ đọc giọng nói | Xong | Từ ngoài trả 404 |
| 0.9 Đối chiếu số người dùng công bố | Chờ chủ dự án | Số phiên và số câu trả lời trong DB không dùng làm bằng chứng được |

Mục 0.4 thuộc dự án khác nên không ghi ở đây.

## Ghi chú cho giai đoạn hiện tại

- **Vấn đề (ai, chuyện gì xảy ra, hiện họ làm gì):** chưa có bằng chứng từ người thật; chờ 2B.
- **Giả định rủi ro nhất:** nhận dạng giọng nói chạy được trong trình duyệt cho tiếng Việt trộn tiếng Anh.
- **Phép thử và ngưỡng đạt, viết trước khi đo (đề xuất, chủ dự án chỉnh):** trên máy trung bình RTF dưới 0,5 và chữ hiện trong 1,5 giây sau khi ngừng nói; WER trên clip tiếng Việt không kém whisper `medium` quá 3 điểm; clip trộn thì ghi số lại để quyết định.
- **Nếu trượt:** giữ nhận dạng trên server, vẫn làm phần chỉ số nói và giao diện.
- **Sẽ làm:** Pha 1 (nền móng), 2A, 2B, 2C.
- **Chưa làm:** phần lõi và giao diện mới (Pha 3, Pha 4), cho tới khi 2B và 2C đã qua hoặc được miễn.

## Quyết định và rủi ro đã nhận

| Ngày | Quyết định | Ai | Rủi ro |
|---|---|---|---|
| 31/12/2026 | Bắt đầu triển khai theo kế hoạch | Chủ dự án | Cổng 1 chưa qua; Pha 3 và Pha 4 vẫn bị chặn |

Còn chờ quyết: 2B và 2C làm với người thật, hay miễn và nhận rủi ro xây thứ chưa ai thử.
