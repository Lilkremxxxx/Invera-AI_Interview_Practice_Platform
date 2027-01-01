# 2C. Luồng màn hình của nguyên mẫu

Mở `index.html` bằng cách bấm đúp. Nguyên mẫu là các file tĩnh, không gọi mạng, không dùng micro thật, không lưu gì. Chữ nhận dạng, điểm và nhận xét đều soạn sẵn, và trên màn hình có ghi là dữ liệu mẫu.

## 1. Luồng chính

```mermaid
flowchart LR
  A[Trang chủ] -->|Thử micro| B[Khối dùng thử]
  B --> A
  A -->|Bắt đầu luyện tập| C[Chuẩn bị]
  C -->|Bắt đầu phỏng vấn| D{Quyền micro}
  D -->|Cho phép| E[Phòng phỏng vấn]
  D -->|Chặn| F[Thiếu quyền micro]
  F -->|Thử lại| D
  F -->|Trả lời bằng chữ| E
  E -->|Câu tiếp theo| E
  E -->|Xem kết quả, hoặc Kết thúc| G[Đang chấm]
  G --> H[Xem lại]
  H -->|Luyện tập lại| C
```

1. **Trang chủ** (`#landing`). Nói trang này làm gì, có khối dùng thử micro và nút "Bắt đầu luyện tập".
2. **Chuẩn bị** (`#setup`). Chọn vai trò và cấp độ trên một trang. Nút "Bắt đầu phỏng vấn" mở hộp thoại xin quyền micro. Hộp thoại này là bản mô phỏng của hộp thoại trình duyệt, và không hiện lại nếu đã cho phép micro ở khối dùng thử.
3. **Phòng phỏng vấn** (`#room`). Ba câu hỏi. Nói lâu hơn phần chữ soạn sẵn (khoảng 30 giây) thì có dòng báo chữ mẫu đã hết, khối cầu vẫn phản ứng. Mỗi câu đi qua bốn trạng thái của khối cầu:

| Khối cầu | Khi nào | Người dùng làm gì |
|---|---|---|
| Đang nói | Invera đọc câu hỏi (bản thử không phát tiếng) | Đọc câu hỏi, hoặc trả lời luôn |
| Đang chờ | Đọc xong câu hỏi, hoặc đã lưu câu trả lời | Bấm "Bắt đầu trả lời" hoặc "Câu tiếp theo" |
| Đang nghe | Đang thu câu trả lời | Nói, rồi bấm "Dừng và lưu" |
| Đang nghĩ | Vừa bấm dừng, hệ thống đang xử lý | Chờ khoảng hai giây |

4. **Xem lại** (`#review`). Điểm chung, sáu tiêu chí, mỗi tiêu chí có một câu trích bấm được để nhảy tới đúng chỗ trong dòng thời gian, rồi dòng thời gian từng câu.

## 2. Các trạng thái khác thường

Mỗi trạng thái phải trả lời ba câu: chuyện gì xảy ra, câu trả lời của tôi còn không, giờ tôi bấm gì.

### Trang chủ (khối dùng thử)

| Trạng thái | Khi nào xảy ra | Người dùng thấy | Việc an toàn tiếp theo |
|---|---|---|---|
| Đang tải | Lần đầu bấm thử, phần nhận dạng giọng nói đang tải | "Đang chuẩn bị bản dùng thử…", phần còn lại của trang vẫn dùng được | Chờ, hoặc bấm "Bỏ qua, vào luyện tập" |
| Trống | Dừng mà chưa nghe thấy tiếng nói | "Chưa nghe thấy bạn nói" và gợi ý kiểm tra micro | "Thử lại" |
| Lỗi | Không tải hoặc không chạy được phần nhận dạng | "Bản dùng thử đang không chạy được", nói rõ buổi luyện tập vẫn mở được | "Thử lại" hoặc "Vào luyện tập" |
| Một phần | Nhận dạng dừng giữa câu | Phần chữ đã nghe được, kèm câu nói rõ là bị thiếu đoạn sau | "Thử lại" hoặc "Vào luyện tập" |
| Thiếu quyền micro | Người dùng chặn micro | Ba bước mở lại quyền | "Thử lại" hoặc "Trả lời bằng chữ" |

### Chuẩn bị

| Trạng thái | Khi nào xảy ra | Người dùng thấy | Việc an toàn tiếp theo |
|---|---|---|---|
| Đang tải | Đang lấy danh sách vai trò | Khung chờ ở chỗ danh sách | Chờ, hoặc "Tải lại danh sách" |
| Trống | Chưa có vai trò nào để chọn | "Chưa có vai trò nào để chọn", kèm bộ câu hỏi chung | "Dùng bộ câu hỏi chung" |
| Lỗi | Không tạo được buổi phỏng vấn | "Không thể tạo buổi phỏng vấn", nói rõ lựa chọn vẫn được giữ và không bị trừ lượt | "Thử lại" |
| Một phần | Vai trò này mới có 2 trong 3 câu hỏi | "Mới có 2 trên 3 câu hỏi cho lựa chọn này" | "Bắt đầu với 2 câu" hoặc "Chọn vai trò khác" |
| Thiếu quyền micro | Chọn "Chặn" ở hộp thoại xin quyền | Ba bước mở lại quyền | "Thử lại" hoặc "Trả lời bằng chữ" |

Bấm "Bắt đầu phỏng vấn" khi chưa chọn vai trò thì hiện lời nhắc ngay tại danh sách và đưa con trỏ tới đó. Nút không bị khoá, vì nút khoá không cho biết còn thiếu gì.

### Phòng phỏng vấn

| Trạng thái | Khi nào xảy ra | Người dùng thấy | Việc an toàn tiếp theo |
|---|---|---|---|
| Đang tải | Đang lấy câu hỏi | "Đang chuẩn bị câu hỏi…" | Chờ, hoặc "Tải lại câu hỏi" |
| Trống | Bấm dừng khi chưa nghe thấy tiếng nói (trong bản thử: dừng trong 1,5 giây đầu) | "Chưa nghe thấy câu trả lời", nói rõ câu này chưa được tính | "Trả lời lại" |
| Lỗi | Mất kết nối khi gửi câu trả lời | "Chưa gửi được câu trả lời", nói rõ câu trả lời vẫn còn trên máy | "Gửi lại" |
| Một phần | Chỉ nhận dạng được phần đầu | Phần chữ đã nhận được và câu báo bị thiếu | "Trả lời lại" hoặc "Giữ phần này" |
| Thiếu quyền micro | Quyền bị chặn hoặc micro bị rút giữa buổi | Ba bước mở lại quyền, nói rõ các câu trước vẫn được giữ | "Thử lại" hoặc "Trả lời bằng chữ" |

"Kết thúc" luôn hỏi lại một lần. Các câu đã trả lời vẫn được chấm.

### Xem lại

| Trạng thái | Khi nào xảy ra | Người dùng thấy | Việc an toàn tiếp theo |
|---|---|---|---|
| Đang tải | Vừa xong buổi, đang chấm | "Đang chấm điểm…", nói rõ có thể rời trang và xem lại sau | Chờ, hoặc "Về trang chủ" |
| Trống | Kết thúc khi chưa trả lời câu nào | "Chưa có câu trả lời để chấm" | "Bắt đầu buổi khác" |
| Lỗi | Không chấm được | "Chưa chấm được buổi này", nói rõ câu trả lời đã được lưu | "Chấm lại" |
| Một phần | Một câu chưa chấm xong, hoặc kết thúc sớm | Điểm tạm tính và số câu đã chấm. Tiêu chí lấy câu trích từ câu chưa có thì để trống điểm, không đoán | "Kiểm tra lại", hoặc đọc phần đã có |
| Thiếu quyền micro | Buổi này trả lời bằng chữ | Điểm và câu trích như thường. Chỗ chỉ số nói ghi rõ vì sao không có | Đọc kết quả, hoặc "Luyện tập lại" bằng giọng nói |

## 3. Bảng điều khiển của người điều phối

- Bấm **F2** để mở hoặc đóng (một số laptop phải bấm **Fn + F2**). Esc cũng đóng được. Khi đóng, bảng không hiện và phím Tab không đi vào.
- Chọn màn hình, rồi chọn trạng thái. Trạng thái giữ nguyên cho tới khi bấm nút trên màn hình hoặc chọn "Bình thường".
- "Làm lại từ đầu" xoá lựa chọn và đưa về trang chủ cho người thử tiếp theo.
- Trên điện thoại không có F2: thêm đuôi vào địa chỉ, ví dụ `index.html#room/error`. Các đuôi: `loading`, `empty`, `error`, `partial`, `denied`.

## 4. Khác với sản phẩm hiện tại và với kế hoạch

- **Chỉ có giọng nói, không có camera.** Sản phẩm hiện tại trả lời qua camera. Mục 3.2 của kế hoạch đặt trọng tâm vào giọng nói, nên nguyên mẫu thử đúng phần đó.
- **Ba câu hỏi.** Sản phẩm cho chọn 5, 10 hoặc 15 câu. Ba câu đủ để thử luồng trong 20 đến 30 phút.
- **Bỏ bước đăng ký.** Kết quả thử không nói gì về trang đăng ký.
- **Chuẩn bị gói vào một trang** thay vì ba bước. Ngôn ngữ phỏng vấn đi theo ngôn ngữ giao diện, không có lựa chọn riêng.
- **Khối cầu vẽ bằng canvas 2D** và chạy theo âm lượng soạn sẵn. Bản thật dùng 3D theo mục 3.5.
- **Chưa có giao diện tối.**

Các phần lấy từ sản phẩm: màu và cỡ chữ từ `FE/src/index.css` và `FE/tailwind.config.ts`; tên vai trò, cấp độ từ `FE/src/lib/mock-data.ts`; sáu tiêu chí, trọng số và cách quy ra thang 10 từ `BE/app/services/scoring.py` (câu hỏi hành vi, cấp Fresher); khoảng tốc độ nói 90 đến 140 từ mỗi phút và quãng ngừng trên 3 giây từ `WebcamTelemetry.tsx`.

Cần biết: khoảng 90 đến 140 là số đang dùng trong code, chưa ai kiểm với tiếng Việt, nơi mỗi âm tiết được đếm thành một từ. Dòng chữ về âm thanh xử lý trên máy người dùng cũng chỉ đúng nếu phép thử 2A đạt.
