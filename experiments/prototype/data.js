'use strict';
// Dữ liệu mẫu soạn sẵn. Không phải lời của người thật. Mỗi chuỗi có hai bản: [vi, en].
// Đoạn lời nói: [giây bắt đầu, giây kết thúc, [vi, en], ghi chú?]. Từ đệm nằm trong {ngoặc nhọn}.

const ROLES = [
  ['frontend', ['Lập trình viên Frontend', 'Frontend Developer']],
  ['business_analyst', ['Business Analyst', 'Business Analyst']],
  ['accountant', ['Kế toán', 'Accountant']],
  ['marketing_executive', ['Nhân viên marketing', 'Marketing Executive']],
];

const LEVELS = [
  ['intern', ['Thực tập sinh', 'Intern'], ['Cấp độ đầu vào, học các kiến thức cơ bản', 'Entry level, learning the basics']],
  ['fresher', ['Fresher', 'Fresher'], ['Mới tốt nghiệp hoặc mới bắt đầu đi làm', 'Recently graduated or just starting out']],
  ['junior', ['Junior', 'Junior'], ['0-2 năm kinh nghiệm', '0-2 years of experience']],
];

const DEMO = [
  [0.6, 5.5, ['Xin chào, đây là câu mẫu để bạn thấy chữ hiện ra trong lúc nói.', 'Hello, this is a sample sentence that shows words appearing as you speak.']],
];

const QUESTIONS = [
  {
    text: ['Hãy kể về bản thân bạn và lý do bạn quan tâm đến vị trí này.', 'Tell me about yourself and why you are interested in this role.'],
    score: 7.0,
    said: [
      [0.6, 6, ['Em chào anh chị, em là Ứng Viên Mẫu, sinh viên năm cuối.', 'Hello, I am Sample Candidate, a final-year student.'], ['Vào thẳng phần giới thiệu, ngắn gọn.', 'Gets straight to the introduction.']],
      [6.5, 14, ['Em quan tâm vị trí này vì công việc đúng với phần em thích nhất khi làm bài nhóm ở trường.', 'I am interested in this role because it matches the part I enjoyed most in my group projects at university.'], ['Nối được lý do với việc đã làm.', 'Links the reason to past work.']],
      [18, 24, ['{Ờ}, em đã làm hai dự án, trong đó em phụ trách phần trình bày.', '{Um}, I have done two projects, and I was in charge of the presentation part.']],
      [24.5, 30, ['Em mong được học cách làm việc trong một nhóm có quy trình rõ ràng.', 'I hope to learn how to work in a team with a clear process.']],
    ],
  },
  {
    text: ['Mô tả một dự án thách thức mà bạn đã làm việc và cách bạn vượt qua các trở ngại.', 'Describe a challenging project you worked on and how you overcame the obstacles.'],
    score: 6.4,
    said: [
      [0.6, 6, ['Ở Dự Án Mẫu, nhóm em có bốn người và bị trễ ba ngày so với kế hoạch.', 'On Sample Project, our team of four was three days behind schedule.'], ['Nêu rõ bối cảnh và vấn đề.', 'States the context and the problem clearly.']],
      [6.5, 13, ['Em liệt kê lại từng việc thì thấy phần thu thập dữ liệu chiếm nhiều thời gian nhất.', 'I listed every task again and saw that collecting data was taking the most time.'], ['Tìm nguyên nhân trước khi sửa.', 'Looks for the cause before fixing.']],
      [13.5, 19, ['{Ờ}, sau đó em với một bạn nữa làm phần đó trước, việc khác lùi lại.', '{Um}, then another teammate and I did that part first and moved the rest back.']],
      [23, 29, ['Kết quả là nhóm nộp đúng hạn, nhưng em chưa ghi lại con số cụ thể nào.', 'As a result we delivered on time, but I did not write down any specific number.'], ['Có kết quả, còn thiếu con số để người nghe hình dung.', 'Has a result, but no number to make it concrete.']],
    ],
  },
  {
    text: ['Bạn xử lý bất đồng với các thành viên trong nhóm như thế nào?', 'How do you handle disagreements with teammates?'],
    score: 6.4,
    said: [
      [0.6, 7, ['Em hỏi lý do của bạn ấy trước, rồi viết hai phương án ra để cả nhóm cùng so sánh.', 'I ask for their reasons first, then write both options down so the whole team can compare them.'], ['Các bước cụ thể, làm theo được.', 'Concrete steps that others could follow.']],
      [7.5, 13, ['Có lần bọn em chọn cách của bạn kia vì làm nhanh hơn và kịp hạn.', 'Once we chose the other person\'s approach because it was faster and met the deadline.'], ['Có ví dụ, nhưng chưa kể chuyện xảy ra sau đó.', 'Has an example, but not what happened next.']],
      [13.5, 19, ['{Thì là}, em nghĩ quan trọng nhất là cả nhóm hiểu vì sao lại chọn.', '{You know}, I think what matters most is that everyone understands why we chose it.']],
      [19.5, 23, ['Nếu cách đó không ổn thì bọn em tính tiếp.', 'If that did not work, we would figure it out.'], ['Chưa nói sẽ kiểm tra lại khi nào và bằng cách nào.', 'Does not say when or how to check again.']],
    ],
  },
];

// Tên, trọng số và cách quy ra thang 10: BE/app/services/scoring.py (behavioral, fresher). ev = [câu, đoạn].
const CRITERIA = [
  { name: ['Hiểu vấn đề và bối cảnh', 'Problem Understanding & Context'], w: 15, score: 4, ev: [1, 0],
    why: ['Người nghe biết ngay nhóm mấy người và đang vướng gì.', 'The listener knows the team size and the problem straight away.'] },
  { name: ['Độ chính xác nội dung/domain', 'Domain Knowledge & Accuracy'], w: 15, score: 3, ev: [0, 2],
    why: ['Nói được phần việc của mình. Thiếu chi tiết về kỹ năng mà vị trí này cần.', 'Names your own part. Missing detail on the skills this role needs.'] },
  { name: ['Lập luận và bằng chứng', 'Reasoning & Analysis'], w: 20, score: 3, ev: [1, 1],
    why: ['Có tìm nguyên nhân. Nên nói thêm vì sao chọn cách đó.', 'Looks for the cause. Say why you chose that approach.'] },
  { name: ['Giải pháp/kết luận/khuyến nghị', 'Solution & Recommendation'], w: 25, score: 3, ev: [1, 3],
    why: ['Có kết quả. Thêm một con số thì câu trả lời sẽ chắc hơn.', 'There is a result. One number would make it stronger.'] },
  { name: ['Khả thi và quản trị rủi ro', 'Feasibility & Risk Management'], w: 5, score: 2, ev: [2, 3],
    why: ['Chưa nói sẽ làm gì nếu cách đã chọn không ổn.', 'Does not say what you would do if the choice failed.'] },
  { name: ['Giao tiếp', 'Communication'], w: 20, score: 4, ev: [2, 0],
    why: ['Câu ngắn, đi theo từng bước, dễ theo dõi.', 'Short sentences, step by step, easy to follow.'] },
];

// Tự kiểm: trọng số đủ 100, và điểm theo tiêu chí khớp với trung bình điểm các câu.
console.assert(CRITERIA.reduce((s, c) => s + c.w, 0) === 100, 'Trọng số tiêu chí phải cộng lại bằng 100');
console.assert(
  (CRITERIA.reduce((s, c) => s + c.w * c.score, 0) / 50).toFixed(1) ===
  (QUESTIONS.reduce((s, q) => s + q.score, 0) / QUESTIONS.length).toFixed(1),
  'Điểm theo tiêu chí phải khớp trung bình điểm các câu');
