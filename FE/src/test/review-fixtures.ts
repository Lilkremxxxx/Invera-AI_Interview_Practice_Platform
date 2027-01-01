import type { AnswerOut, QuestionOut, SessionDetail } from '../lib/api';

/** Feedback text in the exact shapes `_format_feedback` (BE/app/services/scoring.py) produces. */
export const proFeedback = `Tóm tắt: Có ví dụ thật, kết quả chưa có số.

Tiêu chí chấm:
- Hiểu vấn đề và bối cảnh - strong: Trích dẫn: “nhóm em bị trễ ba ngày” | Đánh giá: Nêu rõ tình huống. (Mức tin cậy bằng chứng: Cao)
- Giải pháp/kết luận/khuyến nghị - weak: Trích dẫn: “nhóm nộp đúng hạn” | Đánh giá: Có kết quả. | Thiếu: Một con số cụ thể.

Điểm tốt:
- Kể đúng trình tự

Điểm cần cải thiện:
- Chưa có số liệu

Câu hỏi follow-up:
- Nhóm đã ưu tiên việc nào trước?`;

export const freeFeedback = `Tóm tắt: Trả lời đúng ý chính.

Tiêu chí chấm:
- Hiểu vấn đề và bối cảnh - strong
- Giải pháp/kết luận/khuyến nghị - mixed

💡 Nâng cấp lên gói Basic hoặc Pro để xem chi tiết đánh giá từng tiêu chí và lộ trình cải thiện!`;

export const question = (id: number, text: string): QuestionOut => ({
  id,
  role: 'frontend',
  level: 'junior',
  text,
  text_vi: text,
  category: 'Hành vi',
  category_vi: 'Hành vi',
  difficulty: 'medium',
});

export const answer = (id: string, questionId: number, fields: Partial<AnswerOut> = {}): AnswerOut => ({
  id,
  session_id: 'session-1',
  question_id: questionId,
  answer_text: 'Ờ, nhóm em bị trễ ba ngày. Cuối cùng nhóm nộp đúng hạn.',
  score: 7,
  feedback: proFeedback,
  submitted_at: '2026-12-01T03:00:00Z',
  ...fields,
});

export const pendingAnswer = (id: string, questionId: number) =>
  answer(id, questionId, { answer_text: 'Đang xử lý...', score: 0, feedback: 'PENDING' });

export const failedAnswer = (id: string, questionId: number) =>
  answer(id, questionId, { score: 0, feedback: 'Lỗi chấm điểm.' });

export const session = (fields: Partial<SessionDetail> = {}): SessionDetail => ({
  id: 'session-1',
  user_id: 'user-1',
  role: 'frontend',
  level: 'junior',
  mode: 'camera',
  language: 'vi',
  status: 'COMPLETED',
  created_at: '2026-12-01T03:00:00Z',
  completed_at: '2026-12-01T03:20:00Z',
  avg_score: 7,
  question_count: 2,
  evaluation_report: '### 2. Verbal Delivery\n- Tốc độ nói: 128 từ/phút',
  practice_plan: null,
  questions: [question(1, 'Kể về một lần nhóm bị trễ hạn.'), question(2, 'Bạn xử lý bất đồng thế nào?')],
  answers: [answer('a1', 1), answer('a2', 2)],
  ...fields,
});
