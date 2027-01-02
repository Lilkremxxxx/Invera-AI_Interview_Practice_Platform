import type { ReviewLanguage, ReviewTurn } from './review-model';

export const getReviewCopy = (language: ReviewLanguage) => {
  const vi = language === 'vi';
  return {
    locale: vi ? 'vi-VN' : 'en-US',
    title: vi ? 'Xem lại buổi phỏng vấn' : 'Interview review',
    back: vi ? 'Về danh sách session' : 'Back to sessions',
    continue: vi ? 'Tiếp tục' : 'Continue',
    newSession: vi ? 'Tạo session mới' : 'Create new session',
    statusCompleted: vi ? 'Hoàn thành' : 'Completed',
    statusGrading: vi ? 'Đợi AI chấm điểm' : 'Waiting for AI grading',
    statusInProgress: vi ? 'Đang làm' : 'In progress',

    exportPdf: vi ? 'Xuất PDF' : 'Export PDF',
    exportDocx: vi ? 'Xuất DOCX' : 'Export DOCX',
    exporting: vi ? 'Đang xuất...' : 'Exporting...',
    exportFailed: vi ? 'Không thể xuất file lúc này.' : 'Unable to export the file right now.',

    loading: vi ? 'Đang tải buổi phỏng vấn' : 'Loading the interview',
    errorTitle: vi ? 'Chưa tải được buổi phỏng vấn' : 'The interview did not load',
    errorBody: vi ? 'Kiểm tra kết nối mạng rồi thử lại. Câu trả lời của bạn không bị mất.' : 'Check your connection and try again. Your answers are not lost.',
    retry: vi ? 'Thử lại' : 'Try again',
    notFoundTitle: vi ? 'Không tìm thấy buổi phỏng vấn này' : 'This interview was not found',
    notFoundBody: vi ? 'Buổi này không còn tồn tại hoặc thuộc về tài khoản khác.' : 'It no longer exists, or it belongs to another account.',

    averageScore: vi ? 'Điểm trung bình' : 'Average score',
    provisional: vi ? 'Tạm tính trên các câu đã chấm' : 'So far, from scored answers only',
    noScore: vi ? 'Chưa có điểm' : 'No score yet',
    answered: vi ? 'Câu đã trả lời' : 'Answered',
    scored: vi ? 'Câu đã chấm' : 'Scored',
    mode: vi ? 'Chế độ' : 'Mode',
    voice: vi ? 'Giọng nói' : 'Voice',

    emptyTitle: vi ? 'Chưa có câu trả lời nào' : 'No answers yet',
    emptyBody: vi ? 'Trả lời ít nhất một câu thì trang này mới có điểm và nhận xét.' : 'Scores and comments appear here after you answer at least one question.',
    scoringTitle: (pending: number) => (vi ? `Đang chấm ${pending} câu` : `Scoring ${pending} ${pending === 1 ? 'answer' : 'answers'}`),
    scoringBody: vi ? 'Trang tự cập nhật, bạn không cần tải lại.' : 'This page updates by itself. No need to reload.',
    partialTitle: (failed: number) => (vi ? `Có ${failed} câu chưa chấm được` : `${failed} ${failed === 1 ? 'answer was' : 'answers were'} not scored`),
    partialBody: vi ? 'Điểm trung bình ở đây chỉ tính các câu đã chấm.' : 'The average here only counts the answers that were scored.',

    criteria: vi ? 'Đánh giá theo tiêu chí' : 'Criteria',
    criteriaEmpty: vi ? 'Chưa có đánh giá theo tiêu chí cho buổi này.' : 'There are no per-criterion comments for this interview.',
    missing: vi ? 'Còn thiếu' : 'Missing',
    seeInAnswer: (where: string) => (vi ? `Xem trong ${where}` : `See it in your answer to ${where}`),
    otherAnswers: (count: number) => (vi ? `Ở ${count} câu khác` : `In ${count} other ${count === 1 ? 'answer' : 'answers'}`),

    speaking: vi ? 'Cách bạn nói' : 'How you spoke',
    pace: vi ? 'Tốc độ nói' : 'Pace',
    paceUnit: vi ? 'từ/phút' : 'words/min',
    paceSlow: vi ? 'hơi chậm' : 'a little slow',
    paceSteady: vi ? 'vừa phải' : 'steady',
    paceFast: vi ? 'hơi nhanh' : 'a little fast',
    pauses: vi ? 'Ngừng trên 3 giây' : 'Pauses over 3 seconds',
    fillers: vi ? 'Từ đệm' : 'Filler words',
    times: vi ? 'lần' : 'times',
    fillersHint: vi ? 'gồm cả “thì”, “là”' : 'includes “like”, “actually”',

    timeline: vi ? 'Các câu trả lời' : 'Your answers',
    yourAnswer: vi ? 'Câu trả lời của bạn' : 'Your answer',
    noTranscript: vi ? '(Không có bản chữ)' : '(No transcript)',
    pendingAnswer: vi ? 'AI đang phân tích câu trả lời và chấm điểm...' : 'AI is analyzing your answer and scoring...',
    failedAnswer: vi ? 'Chưa chấm được câu này.' : 'This answer was not scored.',
    failedTranscript: vi ? 'Không chuyển được giọng nói của câu này thành chữ, nên chưa có điểm.' : 'The recording could not be turned into text, so there is no score.',
    practiseSuggested: vi ? 'Bạn có thể luyện trả lời câu này ở buổi sau.' : 'You can practise this one next time.',
    estimatedScore: vi
      ? 'Điểm tạm tính: lúc đó AI chấm điểm không dùng được, nên điểm này được ước lượng theo từ khóa.'
      : 'Provisional score: the AI grader was unavailable, so this was estimated from keywords.',
    notScored: vi ? 'Không có điểm' : 'Not scored',
    followUp: vi ? 'Câu hỏi thêm' : 'Follow-up',
    suggestedQuestion: vi ? 'Câu hỏi gợi ý' : 'Suggested question',
    turn: ({ number, isFollowUp }: Pick<ReviewTurn, 'number' | 'isFollowUp'>) =>
      vi ? `câu ${number}${isFollowUp ? ', câu hỏi thêm' : ''}` : `question ${number}${isFollowUp ? ', follow-up' : ''}`,
    questionNumber: (number: number) => (vi ? `Câu ${number}` : `Question ${number}`),

    progressTitle: vi ? 'Tiến bộ phi ngôn ngữ qua từng câu' : 'Non-verbal progress by answer',
    progressInsight: vi ? 'So sánh câu đầu và câu cuối' : 'First-to-last comparison',
    progressHint: vi
      ? 'Biểu đồ dùng chỉ số camera đã ghi theo từng câu trả lời.'
      : 'The chart uses the camera indicators recorded with each answer.',
    cameraTitle: vi ? 'Hành vi và cử chỉ trước camera' : 'Behaviour and gestures on camera',
    gaze: vi ? 'Giao tiếp mắt' : 'Eye contact',
    gazeHint: vi ? 'Tỉ lệ thời gian nhìn thẳng màn hình' : 'Time spent looking at the screen',
    smile: vi ? 'Biểu cảm thân thiện' : 'Friendly expression',
    smileHint: vi ? 'Tỉ lệ thời gian mỉm cười' : 'Time spent smiling',
    posture: vi ? 'Tư thế ngồi' : 'Posture',
    postureHint: vi ? 'Tỉ lệ thời gian ngồi thẳng' : 'Time spent sitting up straight',
    stability: vi ? 'Độ ổn định cơ thể' : 'Body stability',
    stabilityHint: vi ? 'Ít rung lắc, ít chuyển động thừa' : 'Little fidgeting or extra movement',
    confidence: vi ? 'Độ tự tin' : 'Confidence',
    confidenceHint: vi ? 'Tổng hợp từ giao tiếp mắt, tư thế và cách trình bày' : 'Combined from eye contact, posture and delivery',
    handGestures: vi ? 'Cử chỉ tay' : 'Hand gestures',
    handGesturesRich: vi ? 'Dùng ngôn ngữ cơ thể phong phú' : 'Rich body language',
    handGesturesModerate: vi ? 'Mức độ vừa phải' : 'Moderate use',
    handGesturesFew: vi ? 'Ít dùng cử chỉ tay' : 'Limited use',

    report: vi ? 'Báo cáo đánh giá tổng quan từ AI' : 'Overall AI evaluation report',
    viewPlan: vi ? 'Xem kế hoạch học tập' : 'View practice plan',
    reportPendingTitle: vi ? 'AI đang chuẩn bị báo cáo' : 'AI is preparing the report',
    reportPendingBody: vi ? 'Báo cáo tổng quan sẽ hiện ở đây khi xong. Trang tự cập nhật.' : 'The overall report will appear here when it is ready. This page updates by itself.',
  };
};

export type ReviewCopy = ReturnType<typeof getReviewCopy>;
