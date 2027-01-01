# Hướng dẫn chấm điểm câu trả lời phỏng vấn

Bạn chấm cùng những câu trả lời mà AI của Invera đã chấm hoặc sẽ chấm, theo đúng bảng tiêu chí của AI. Điểm của bạn là mốc để biết AI chấm sát tới đâu.

Phần chữ tiếng Anh trong bảng là nguyên văn từ sản phẩm (`BE/app/services/scoring.py`). Khi bản dịch và bản tiếng Anh có vẻ khác nhau, hãy theo bản tiếng Anh. Những quy ước do bộ đo đặt thêm nằm riêng ở mục 5.

## 1. Trước khi chấm

- **Không xem điểm AI.** Không mở Invera để xem điểm hay nhận xét của câu đó, không hỏi người đã xem. Nếu lỡ thấy điểm AI của câu nào, để trống câu đó và ghi lý do vào cột `notes`.
- **Không dùng AI khác để chấm hộ.** Tra cứu tài liệu để kiểm tra kiến thức thì được.
- Nếu có hai người chấm, hai người chấm riêng, không trao đổi và không xem điểm của nhau cho tới khi cả hai xong.
- Chấm thử chung 5 câu **không nằm trong bộ dữ liệu**, so với nhau, thống nhất cách hiểu rồi mới chấm thật.
- Chấm theo thứ tự ngẫu nhiên, nghỉ sau khoảng 15 câu. Không quay lại sửa các câu đầu cho "khớp" các câu sau.

## 2. Cách chấm một câu

1. Đọc câu hỏi, vị trí, cấp độ (`level`), độ khó, rồi đọc câu trả lời tham khảo.
2. Đọc hết câu trả lời của ứng viên một lần, chưa cho điểm.
3. Cho điểm **từng tiêu chí một**, số nguyên từ 1 đến 5. Đủ cả 6 tiêu chí.
4. Ghi cờ lỗi nghiêm trọng nếu có (mục 4).
5. **Không tự tính điểm tổng.** Chương trình tính bằng đúng công thức của sản phẩm.

Người chấm 1 điền các cột bắt đầu bằng `g1_`, người chấm 2 điền các cột `g2_`.

## 3. Thang điểm và tiêu chí

### Thang chung cho mọi tiêu chí

| Nguyên văn | Nghĩa |
|---|---|
| 1 = Fails (No evidence, wrong concept, or off-target) | Không đạt: không có dấu hiệu nào, sai khái niệm, hoặc lạc đề |
| 2 = Weak (Thin reasoning, misses constraints, scattered) | Yếu: lập luận mỏng, bỏ sót ràng buộc, rời rạc |
| 3 = Meets (Basic correctness, covers core, lacks depth/trade-offs) | Đạt: đúng cơ bản, có ý cốt lõi, thiếu chiều sâu hoặc đánh đổi |
| 4 = Good (Accurate, structured, trade-offs considered, practical) | Tốt: chính xác, có cấu trúc, có cân nhắc đánh đổi, thực tế |
| 5 = Excellent (Deep, precise, well-contextualised, evidence-backed, persuasive) | Xuất sắc: sâu, chuẩn, đúng bối cảnh, có bằng chứng, thuyết phục |

### Kỳ vọng theo cấp độ

Cùng một câu trả lời, mức mong đợi khác nhau theo cấp độ ứng viên:

- Intern/Fresher: focus on fundamentals, clarity, basic correctness
  (nền tảng, rõ ràng, đúng cơ bản)
- Junior: correct reasoning, practical examples, awareness of trade-offs
  (lập luận đúng, ví dụ thực tế, có nhận ra đánh đổi)
- Mid: depth, prioritisation, risk awareness, stronger judgment
  (chiều sâu, biết ưu tiên, nhận ra rủi ro, phán đoán chắc hơn)
- Senior: strategic trade-offs, operational excellence, mentoring patterns
  (đánh đổi ở tầm chiến lược, vận hành tốt, biết dẫn dắt người khác)
- Lead/Executive: alignment, organization, stakeholder and risk governance
  (thống nhất định hướng, tổ chức, quản trị các bên liên quan và rủi ro)

Sản phẩm hiện chỉ cho chọn từ intern tới senior.

### Tiêu chí 1. Problem Understanding & Context (Hiểu vấn đề và bối cảnh), cột `understanding`

Understanding of the problem, goal, audience, constraints, and success metrics.
(Hiểu vấn đề, mục tiêu, đối tượng, ràng buộc và thước đo thành công.)

| Điểm | Nguyên văn | Nghĩa |
|---|---|---|
| 1 | Misses core problem, goal, or constraints; confuses goal with solution; ignores key stakeholders/context. | Bỏ sót vấn đề cốt lõi, mục tiêu hoặc ràng buộc; nhầm mục tiêu với giải pháp; bỏ qua các bên liên quan hoặc bối cảnh chính. |
| 3 | Grasps basic goals and some constraints; covers the core but lacks deeper context, stakeholders, or decision criteria. | Nắm được mục tiêu cơ bản và vài ràng buộc; có phần cốt lõi nhưng thiếu bối cảnh sâu, các bên liên quan hoặc tiêu chí quyết định. |
| 5 | Sharp framing; clear goals, segments, economics, stakeholders, and KPIs; determines constraints. | Đặt vấn đề sắc; rõ mục tiêu, phân khúc, bài toán kinh tế, các bên liên quan và KPI; xác định được ràng buộc. |

### Tiêu chí 2. Domain Knowledge & Accuracy (Độ chính xác nội dung/domain), cột `accuracy`

Correctness of concepts, terminology, assumptions, and domain constraints.
(Khái niệm, thuật ngữ, giả định và ràng buộc chuyên môn có đúng không.)

| Điểm | Nguyên văn | Nghĩa |
|---|---|---|
| 1 | Core concepts wrong; confuses components/consequences; dangerous or baseless assumptions. | Sai khái niệm cốt lõi; nhầm thành phần hoặc hệ quả; giả định nguy hiểm hoặc vô căn cứ. |
| 3 | Mostly correct for common cases; minor gaps in edge cases or important dependencies. | Phần lớn đúng với trường hợp thường gặp; hở nhỏ ở trường hợp biên hoặc các phụ thuộc quan trọng. |
| 5 | Accurate and well-contextualised; clearly states assumptions, dependencies, edge cases, and limits. | Chính xác và đúng bối cảnh; nêu rõ giả định, phụ thuộc, trường hợp biên và giới hạn. |

### Tiêu chí 3. Reasoning & Analysis (Lập luận và bằng chứng), cột `reasoning`

Coherence of logic, quantitative reasoning, prioritization, and trade-off analysis.
(Logic mạch lạc, lập luận có số liệu, biết ưu tiên và phân tích đánh đổi.)

| Điểm | Nguyên văn | Nghĩa |
|---|---|---|
| 1 | Claims without evidence; weak or disjointed logic; wrong or irrelevant numbers. | Khẳng định không có bằng chứng; logic yếu hoặc đứt đoạn; số liệu sai hoặc không liên quan. |
| 3 | Basic logic and/or quantification; structure exists but assumptions are not explicit; thin sensitivity/depth. | Có logic hoặc định lượng cơ bản; có cấu trúc nhưng không nói rõ giả định; chiều sâu còn mỏng. |
| 5 | Tight and structured analysis; clear assumptions; distinguishes signal from noise; sufficient quantification for decisions. | Phân tích chặt và có cấu trúc; giả định rõ; tách được tín hiệu khỏi nhiễu; đủ định lượng để ra quyết định. |

### Tiêu chí 4. Solution & Recommendation (Giải pháp/kết luận/khuyến nghị), cột `solution`

Clarity, feasibility, prioritization, and impact of the proposed recommendation or solution.
(Khuyến nghị hoặc giải pháp có rõ, làm được, có ưu tiên và có tác động không.)

| Điểm | Nguyên văn | Nghĩa |
|---|---|---|
| 1 | Vague recommendation; lists options without choosing or prioritising; solution is not actionable. | Khuyến nghị mơ hồ; liệt kê phương án mà không chọn hay xếp ưu tiên; không hành động được. |
| 3 | Reasonable proposal; basic prioritization; link to goals is acceptable but not fully optimized. | Đề xuất hợp lý; có ưu tiên cơ bản; gắn với mục tiêu ở mức chấp nhận được, chưa tối ưu. |
| 5 | Clear choice; justified trade-offs; prioritises by impact-feasibility; persuasive and actionable action plan. | Chọn rõ ràng; giải thích được đánh đổi; ưu tiên theo tác động và khả thi; kế hoạch thuyết phục, làm được. |

### Tiêu chí 5. Feasibility & Risk Management (Khả thi và quản trị rủi ro), cột `feasibility`

Realism of execution (timeline, budget, testing, monitoring, security, rollback, compliance, ethics).
(Tính thực tế khi triển khai: thời gian, ngân sách, kiểm thử, giám sát, bảo mật, đường lui, tuân thủ, đạo đức.)

| Điểm | Nguyên văn | Nghĩa |
|---|---|---|
| 1 | Looks good on paper but ignores rollout risks, testing, monitoring, security, resources, or compliance. | Nghe hay trên giấy nhưng bỏ qua rủi ro triển khai, kiểm thử, giám sát, bảo mật, nguồn lực hoặc tuân thủ. |
| 3 | Mentions basic testing, rollout steps, or risks; lacks concrete mitigations, ownership, or rollback controls. | Có nhắc tới kiểm thử, các bước triển khai hoặc rủi ro cơ bản; thiếu cách giảm rủi ro cụ thể, người chịu trách nhiệm hoặc đường lui. |
| 5 | Actionable rollout/deployment plan; clear controls, testing, monitoring, owner/timeline; risks and mitigation stated. | Kế hoạch triển khai làm được; rõ kiểm soát, kiểm thử, giám sát, người phụ trách và thời gian; nêu rủi ro kèm cách giảm. |

### Tiêu chí 6. Communication (Giao tiếp), cột `communication`

Structure, conciseness, audience fit, signposting, and clarity of expression.
(Cấu trúc, ngắn gọn, hợp người nghe, có dẫn dắt, diễn đạt rõ.)

| Điểm | Nguyên văn | Nghĩa |
|---|---|---|
| 1 | Hard to follow; rambling; wrong terminology; disjointed structure; unclear 'so what'. | Khó theo dõi; lan man; sai thuật ngữ; cấu trúc đứt đoạn; không rõ rút ra điều gì. |
| 3 | Understandable but wordy; missing executive summary or does not anticipate objections; basic signposting. | Hiểu được nhưng dài dòng; thiếu câu tóm ý hoặc không lường trước phản biện; dẫn dắt cơ bản. |
| 5 | Executive-ready; issue-to-recommendation flow; tight structure and concise delivery; makes complex ideas easy. | Nói được với lãnh đạo; đi từ vấn đề tới khuyến nghị; cấu trúc chặt, gọn; làm ý phức tạp thành dễ hiểu. |

### Ba quy tắc chung mà AI cũng được giao

- Câu trả lời tham khảo chỉ là mốc về độ sâu, **không phải danh sách bắt buộc**. Diễn đạt khác mà đúng, lập luận rõ, ví dụ hữu ích thì vẫn được điểm.
- Khung STAR (bối cảnh, nhiệm vụ, hành động, kết quả) không bắt buộc để đạt điểm cao. Nếu ứng viên trình bày rõ theo STAR, coi đó là điểm cộng, nhưng mỗi tiêu chí không vượt quá 5.
- Dùng cả thang 1 đến 5, đừng chỉ quanh quẩn ở 2, 3, 4.

## 4. Cờ lỗi nghiêm trọng

Điền vào cột `g1_flags` (hoặc `g2_flags`), nhiều cờ thì cách nhau bằng dấu cách. Không có lỗi thì để trống. Mỗi cờ đặt trần cho điểm tổng, nên chỉ dùng khi chỉ ra được đúng câu chữ vi phạm.

| Cờ | Nguyên văn | Nghĩa |
|---|---|---|
| `fabrication` | Candidate fabricated data, background, or technical terms that do not exist. | Bịa số liệu, kinh nghiệm hoặc thuật ngữ không tồn tại. |
| `core_error` | Major conceptual error that invalidates the entire solution/conclusions. | Sai khái niệm nặng tới mức cả giải pháp hoặc kết luận không còn giá trị. |
| `safety_violation` | Proposes designs/actions causing major security, privacy, legal, compliance, or safety risks. | Đề xuất gây rủi ro lớn về bảo mật, riêng tư, pháp lý, tuân thủ hoặc an toàn. |
| `off_target` | Candidate did not answer the question asked at all, despite good delivery. | Hoàn toàn không trả lời câu được hỏi, dù trình bày tốt. |

## 5. Trường hợp khó xử (quy ước của bộ đo)

Sản phẩm không quy định các trường hợp này. Người chấm theo cùng một quy ước để điểm so được với nhau.

- **Mức 2 và mức 4** không có mô tả riêng cho từng tiêu chí. Cho 4 khi đạt trọn mức 3 và có ít nhất một ý của mức 5. Cho 2 khi có vài ý của mức 3 nhưng vẫn mắc ít nhất một lỗi của mức 1.
- **Phân vân giữa hai mức:** chọn mức thấp hơn nếu không chỉ ra được câu nào trong bài chứng minh cho mức cao hơn.
- **Tiêu chí không được nhắc tới** (ví dụ câu hỏi định nghĩa, ứng viên không nói gì về rủi ro): cho 1, vì thang ghi "No evidence". Không có lựa chọn "không áp dụng". Đừng cho điểm vì đoán ứng viên chắc là biết.
- **Một lỗi, một chỗ:** sai kiến thức thì trừ ở `accuracy`. Chỉ trừ thêm ở `reasoning` nếu bản thân lập luận cũng hỏng.
- **Trả lời hay nhưng lạc đề:** `understanding` là 1 và đặt cờ `off_target`. `communication` vẫn chấm theo cách trình bày.
- **Trả lời đúng một phần câu hỏi:** không đặt `off_target`, trừ ở `understanding`.
- **Lỗi do máy chuyển giọng nói thành chữ:** nếu vẫn đoán chắc được từ gốc thì không trừ. Nếu không đoán được thì chấm đúng theo chữ đang có, vì AI cũng chỉ thấy chừng đó.
- **Từ đệm, nói lặp:** chỉ trừ ở `communication`, và chỉ khi làm khó hiểu.
- **Tiếng Việt xen tiếng Anh:** không trừ khi đó là thuật ngữ thông dụng trong nghề.
- **Dài không có nghĩa là tốt.** Chấm theo nội dung, không theo số chữ.
- **Câu rất ngắn:** vẫn chấm đủ 6 tiêu chí.
- **Bạn không đủ chuyên môn để biết đúng sai:** để trống cả 6 điểm và ghi vào `notes`. Đừng đoán.
- **Nhận ra người trả lời, hoặc thấy tên, số điện thoại, email trong bài:** dừng câu đó và báo người quản lý dữ liệu để xoá.
