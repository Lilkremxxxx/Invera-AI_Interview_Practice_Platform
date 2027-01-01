export type LandingLanguage = 'vi' | 'en';

// Every fact here is checked against the backend: app/core/question_bank.py, app/services/plans.py,
// app/services/scoring.py and app/services/interview_stt.py. Change them together.
export const getLandingCopy = (language: LandingLanguage) => {
  const vi = language === 'vi';
  return {
    sample: vi ? 'Buổi mẫu' : 'Sample session',

    headline: vi ? 'Tập nói trước khi phỏng vấn thật' : 'Say it out loud before the real interview',
    lead: vi
      ? 'Invera hỏi, bạn trả lời trước camera. Sau đó bạn đọc lại lời mình, xem điểm và xem câu nào làm nên điểm đó.'
      : 'Invera asks, you answer on camera. Then you read back your own words, see the score, and see which sentence earned it.',
    trialNote: vi ? 'Tài khoản mới có một buổi dùng thử miễn phí.' : 'A new account includes one free trial session.',

    room: vi ? 'Một câu hỏi trong buổi mẫu' : 'One question from a sample session',
    roomProgress: vi ? 'Câu 2 / 5' : 'Question 2 / 5',
    roomQuestion: vi
      ? 'Kể về một lần nhóm của bạn bị trễ hạn. Bạn đã làm gì?'
      : 'Tell me about a time your team was running late. What did you do?',
    roomCaption: vi ? 'Lời bạn nói' : 'Your words',
    roomScore: vi ? 'Điểm câu này' : 'Score for this answer',
    replay: vi ? 'Phát lại' : 'Replay',

    answer: vi
      ? 'Dạ, nhóm em bị trễ ba ngày so với kế hoạch. Em liệt kê lại từng việc thì thấy phần thu thập dữ liệu chiếm nhiều thời gian nhất. Kết quả là nhóm nộp đúng hạn.'
      : 'Um, we were three days behind the plan. I basically listed every task and, uh, saw that collecting the data took the most time. In the end we delivered on time.',
    quote: vi ? '“Kết quả là nhóm nộp đúng hạn”' : '“In the end we delivered on time”',

    beats: vi ? 'Một buổi luyện có ba bước' : 'A session has three steps',
    prepare: vi ? 'Chuẩn bị' : 'Prepare',
    prepareBody: (roles: number, counts: string) => (vi
      ? `Chọn một trong ${roles} vai trò, cấp độ của bạn và số câu: ${counts}. Câu hỏi có tiếng Việt và tiếng Anh.`
      : `Pick one of ${roles} roles, your level, and how many questions: ${counts}. Questions come in Vietnamese and English.`),
    levels: vi ? 'Cấp độ' : 'Levels',
    practise: vi ? 'Luyện tập' : 'Practise',
    practiseBody: vi
      ? 'Bạn nói, Invera ghi lại. Trả lời xong, bạn có thể nhận thêm một câu hỏi dựa trên chính điều bạn vừa nói.'
      : 'You speak, Invera records. After an answer you may get one more question, based on what you just said.',
    followUp: vi ? 'Câu hỏi thêm' : 'Follow-up',
    followUpSample: vi ? 'Bạn đã bỏ bớt việc nào để kịp hạn?' : 'Which task did you drop to make the deadline?',
    // The words the backend counts as fillers in `answer` (the word lists are in app/api/endpoints/sessions.py).
    fillers: vi ? ['dạ', 'thì', 'là'] : ['um', 'basically', 'uh'],
    indicators: vi
      ? [['Tốc độ nói', '124', 'từ/phút'], ['Từ đệm', '3', 'lần']]
      : [['Pace', '124', 'words/min'], ['Filler words', '3', 'times']],
    review: vi ? 'Xem lại' : 'Review',
    reviewBody: vi
      ? 'Mỗi tiêu chí có mức đánh giá. Từ gói Basic, bạn thấy cả câu mình đã nói làm căn cứ. Bấm vào câu trích để xem nó nằm ở đâu trong câu trả lời.'
      : 'Each criterion gets a level. From the Basic plan you also see the sentence it rests on. Select the quote to see where it sits in your answer.',
    criteria: (vi
      ? [['Hiểu vấn đề và bối cảnh', 'strong'], ['Độ chính xác nội dung', 'mixed'], ['Lập luận và bằng chứng', 'strong'], ['Giải pháp và khuyến nghị', 'mixed'], ['Khả thi và quản trị rủi ro', 'weak'], ['Giao tiếp', 'strong']]
      : [['Problem understanding and context', 'strong'], ['Domain knowledge and accuracy', 'mixed'], ['Reasoning and analysis', 'strong'], ['Solution and recommendation', 'mixed'], ['Feasibility and risk', 'weak'], ['Communication', 'strong']]
    ) as [string, 'strong' | 'mixed' | 'weak'][],
    /** Index in `criteria` of the one the quote belongs to. */
    quotedCriterion: 3,
    criterionComment: vi ? 'Có kết quả. Thêm một con số thì câu trả lời sẽ chắc hơn.' : 'There is a result. A number would make the answer stronger.',
    showQuote: vi ? 'Xem trong câu trả lời' : 'See it in the answer',

    pricing: vi ? 'Bảng giá' : 'Pricing',
    pricingBody: vi ? 'Số buổi được tính lại mỗi 30 ngày, kể cả khi trả theo năm.' : 'Sessions renew every 30 days, also when you pay by the year.',
    free: vi ? 'Miễn phí' : 'Free',
    perMonth: vi ? '/ tháng' : '/ month',
    perYear: (price: string) => (vi ? `hoặc ${price} / năm` : `or ${price} / year`),
    trialSessions: vi ? '1 buổi dùng thử' : '1 trial session',
    sessions: (count: number) => (vi ? `${count} buổi mỗi 30 ngày` : `${count} sessions every 30 days`),
    planFeatures: {
      free: vi
        ? ['Điểm và tóm tắt cho từng câu', 'Mức đánh giá theo tiêu chí']
        : ['A score and a summary for each answer', 'A level for each criterion'],
      basic: vi
        ? ['Thêm câu trích, nhận xét và phần còn thiếu theo tiêu chí', 'Hỏi đáp với AI']
        : ['Adds the quote, a comment and what is missing for each criterion', 'Questions and answers with AI'],
      pro: vi
        ? ['Mọi thứ của Basic', 'Điểm mạnh, việc nên sửa trước và khung trả lời tốt hơn', 'Live session với người phỏng vấn AI', 'Xuất báo cáo PDF và DOCX']
        : ['Everything in Basic', 'Strengths, what to fix first, and a stronger outline', 'Live session with an AI interviewer', 'PDF and DOCX export'],
      premium: vi ? ['Mọi thứ của Pro', 'Nhiều buổi luyện hơn'] : ['Everything in Pro', 'More sessions'],
    } as Record<string, string[]>,

    faq: vi ? 'Câu hỏi thường gặp' : 'Frequently asked questions',
    faqItems: vi
      ? [
          ['Điểm được chấm thế nào?', 'Một mô hình AI đọc phần chữ của câu trả lời và đánh giá theo sáu tiêu chí, từ hiểu vấn đề đến giao tiếp. Mỗi câu có điểm trên 10. Điểm giúp bạn biết nên tập gì tiếp, không dự đoán kết quả tuyển dụng.'],
          ['Giọng nói và video của tôi đi đâu?', 'Hình từ camera được phân tích ngay trong trình duyệt và không gửi đi. Phần âm thanh được gửi tới máy chủ Invera để chuyển thành chữ. Phần chữ được lưu trong tài khoản của bạn và gửi tới một dịch vụ AI bên ngoài để chấm điểm. Bạn có thể xoá tài khoản trong phần Cài đặt.'],
          ['Tôi cần chuẩn bị gì?', 'Một trình duyệt có camera và micro. Bạn cần bật camera trước khi ghi câu trả lời.'],
          ['Tôi có thể luyện bằng tiếng Anh không?', 'Có. Bạn chọn tiếng Việt hoặc tiếng Anh khi tạo buổi luyện.'],
        ]
      : [
          ['How is an answer scored?', 'An AI model reads the text of your answer and rates it on six criteria, from understanding the problem to communication. Each answer gets a score out of 10. The score tells you what to practise next. It does not predict a hiring decision.'],
          ['Where do my voice and video go?', 'The camera picture is analysed in your browser and is not sent. The audio is sent to the Invera server to be turned into text. The text is stored in your account and sent to an outside AI service for scoring. You can delete your account in Settings.'],
          ['What do I need?', 'A browser with a camera and a microphone. The camera has to be on before you record an answer.'],
          ['Can I practise in English?', 'Yes. You choose Vietnamese or English when you create a session.'],
        ],

    closing: vi ? 'Nói câu trả lời đầu tiên ngay hôm nay' : 'Say your first answer today',
  };
};
