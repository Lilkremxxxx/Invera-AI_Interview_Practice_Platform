# PROCESS: Invera, vòng làm lại

- **Giai đoạn hiện tại:** 7. Kiểm thử. Pha 3 đến 5 đã vào `main`, **chưa triển khai**; production vẫn chạy bản của Pha 1
- **Việc kế tiếp:** chủ dự án quyết ngày triển khai; thu clip giọng nói và chạy trang đo trên thiết bị thật (2A)
- **Công cụ đi kèm:** Superpowers có, ECC có (31/12/2026)
- **Cập nhật lần cuối:** 01/01/2027

## Các giai đoạn

Trạng thái: `chưa bắt đầu`, `đang làm`, `GO`, `NO-GO`, `MIỄN`. GO phải có bằng chứng. MIỄN phải ghi ai quyết và rủi ro nhận.

| # | Giai đoạn | Trạng thái | Bằng chứng hoặc rủi ro đã nhận | Ngày |
|---|---|---|---|---|
| 1 | Khám phá (dừng hẳn) | MIỄN | Chủ dự án miễn 2B. Xem cổng 1 | 01/01/2027 |
| 2 | Yêu cầu | đang làm | Mỗi phần có kế hoạch riêng trong `docs/plans/` | 01/01/2027 |
| 3 | UX/UI (dừng hẳn) | MIỄN | Chủ dự án miễn 2C. Xem cổng 3 | 01/01/2027 |
| 4 | Kiến trúc | đang làm | Hàng đợi chấm điểm, nguồn điểm, audio câu hỏi, CSP: `docs/plans/pha3-*.md` | 01/01/2027 |
| 5 | Nền móng | GO | Xem cổng 5; Pha 1 đã merge và triển khai | 01/01/2027 |
| 6 | Xây dựng | đang làm | PR 5 đến 23. Còn chờ 2A: 3.1, 3.2, 3.5 | 01/01/2027 |
| 7 | Kiểm thử (dừng hẳn) | NO-GO | Xem cổng 7 | 01/01/2027 |
| 8 | Sẵn sàng vận hành (dừng hẳn) | NO-GO | Xem cổng 8 | 01/01/2027 |
| 9 | Phát hành | chưa bắt đầu | | |
| 10 | Giám sát, sự cố | chưa bắt đầu | | |
| 11 | Bảo trì, ngừng dịch vụ | chưa bắt đầu | | |

Bảng này tính cho vòng làm lại. Bản hiện tại vẫn chạy ở `https://invera.pp.ua`.

Cổng 1 và cổng 3 được miễn nên Pha 3 và Pha 4 đã được xây. Cổng 7 và cổng 8 không được miễn, nên chưa mở bản mới cho người dùng.

### Cổng 1 (khám phá): MIỄN

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| Người thật cho thấy vấn đề có thật | Chưa có cuộc trò chuyện nào với người dùng được ghi lại | THIẾU |
| Giả định rủi ro nhất đã thử theo ngưỡng đặt trước | Nhận dạng trong trình duyệt cho tiếng Việt trộn Anh: chưa đo | THIẾU |

Chủ dự án miễn 2B ngày 01/01/2027. **2A không được miễn**: bộ đo đã có trong `experiments/stt-lab/`, còn thiếu 30 clip giọng thật có lời chép và kết quả trên máy yếu, máy trung bình, điện thoại Android. Chưa có số thì chưa chuyển nhận dạng vào trình duyệt.

### Cổng 3 (giao diện): MIỄN

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| 4 trên 5 người thật tự làm xong việc chính trên nguyên mẫu | Có nguyên mẫu bấm được trong `experiments/prototype/`, chưa ai thử | THIẾU |

Chủ dự án miễn ngày 01/01/2027. Rủi ro: giao diện mới chưa có người dùng thật nào thử.

### Cổng 5 (nền móng): GO

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| CI chặn được thay đổi hỏng | 01/01/2027: đẩy một test cố ý sai lên nhánh tạm, job `backend` báo đỏ, các job khác xanh. CI có test, Postgres thật, kiểm kiểu, build và quét bí mật; quét lỗ hổng thư viện mới chỉ cảnh báo | OK |
| Không có bí mật trong Git | Đã rà lịch sử Git; CI quét bí mật trên mỗi lần push | OK |

### Cổng 7 (kiểm thử): NO-GO

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| Không còn lỗi nghiêm trọng đã biết trên đúng bản sẽ phát hành | CI trên `main`: test backend, test giao diện, Postgres thật, test đầu cuối trên Chromium với API giả | OK cho phần CI phủ được |
| Chạy thử trên thiết bị thật | Chưa thử trên điện thoại, micro, camera thật, Safari, Firefox, trình đọc màn hình | THIẾU |
| Chạy thử với dịch vụ thật | Bản mới chưa chạy với model chấm điểm, giọng đọc và nhận dạng thật | THIẾU |
| Chấm điểm đủ tin | Bộ đánh giá có trong `eval/scoring/`, chưa có điểm của người chấm | THIẾU |

### Cổng 8 (sẵn sàng vận hành): NO-GO

| Điều kiện | Bằng chứng | Trạng thái |
|---|---|---|
| Khôi phục được một bản sao lưu | 01/01/2027: khôi phục vào container tạm trong 5 giây, đủ 35 bảng, số dòng khớp. Cách làm: `docs/operations.md` | OK |
| Có sao lưu theo lịch | Chưa có | THIẾU |
| Đã quay lui thử một bản phát hành | Chưa, cần có một lần phát hành | THIẾU |
| Một cảnh báo tới được người vận hành | Chưa | THIẾU |

Việc chặn: bật lịch sao lưu (khoảng 15 phút), quay lui thử khi triển khai (khoảng 30 phút), thử một cảnh báo (khoảng 15 phút). Thời gian là ước lượng.

## Pha 0 (sửa gấp)

| Việc | Trạng thái | Bằng chứng |
|---|---|---|
| 0.1 Khôi phục trang | Xong | `https://invera.pp.ua/` trả 200 |
| 0.2 Sao lưu trước khi sửa | Xong | Đã khôi phục thử ngày 01/01/2027, xem cổng 8 |
| 0.3 Sửa đường dẫn dịch vụ | Xong | Sau khi khởi động lại, `/healthz` trả 200 |
| 0.5 Gỡ số liệu ngẫu nhiên ở trang quản trị | Xong | Test `test_admin_stats_reports_active_users_from_database` |
| 0.6 Timeout, giới hạn tần suất và độ dài cho phần giọng nói | Xong | 8 test mới. Các ngưỡng là điểm khởi đầu, chưa đo |
| 0.7 Commit phần đang chạy trên production | Xong | Đã merge vào `main`, CI xanh |
| 0.8 Đóng tên miền phụ của dịch vụ đọc giọng nói | Xong | Từ ngoài trả 404 |
| 0.9 Đối chiếu số liệu công bố | Chờ chủ dự án | |

Mục 0.4 thuộc dự án khác nên không ghi ở đây.

## Ghi chú cho giai đoạn hiện tại

- **Vấn đề (ai, chuyện gì xảy ra, hiện họ làm gì):** chưa có bằng chứng từ người thật; chờ 2B.
- **Giả định rủi ro nhất:** nhận dạng giọng nói chạy được trong trình duyệt cho tiếng Việt trộn tiếng Anh.
- **Phép thử và ngưỡng đạt, viết trước khi đo (đề xuất, chủ dự án chỉnh):** trên máy trung bình RTF dưới 0,5 và chữ hiện trong 1,5 giây sau khi ngừng nói; WER trên clip tiếng Việt không kém whisper `medium` quá 3 điểm; clip trộn thì ghi số lại để quyết định.
- **Nếu trượt:** giữ nhận dạng trên server, vẫn làm phần chỉ số nói và giao diện.
- **Đã làm:** Pha 1, phần không phụ thuộc 2A của Pha 3, Pha 4, kiểm thử của Pha 5.
- **Chờ 2A:** nhận dạng trong trình duyệt (3.1), phần lớn chỉ số nói (3.2), 3.5.

## Quyết định và rủi ro đã nhận

| Ngày | Quyết định | Ai | Rủi ro |
|---|---|---|---|
| 31/12/2026 | Bắt đầu triển khai theo kế hoạch | Chủ dự án | Cổng 1 chưa qua; Pha 3 và Pha 4 vẫn bị chặn |
| 01/01/2027 | Miễn 2B và 2C, làm tiếp Pha 3 đến 5 | Chủ dự án | Có thể xây thứ chưa ai cần hoặc chưa ai dùng được |

Còn chờ quyết: ngày triển khai.
