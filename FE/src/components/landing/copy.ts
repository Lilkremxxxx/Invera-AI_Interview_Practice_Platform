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
    roomQuestion: vi
      ? 'Kể về một lần nhóm của bạn bị trễ hạn. Bạn đã làm gì?'
      : 'Tell me about a time your team was running late. What did you do?',
    roomCaption: vi ? 'Lời bạn nói' : 'Your words',
    roomScore: vi ? 'Điểm câu trả lời' : 'Score for this answer',
    replay: vi ? 'Phát lại' : 'Replay',

    answer: vi
      ? 'Dạ, nhóm em bị trễ ba ngày so với kế hoạch. Em liệt kê lại từng việc thì thấy phần thu thập dữ liệu chiếm nhiều thời gian nhất. Kết quả là nhóm nộp đúng hạn.'
      : 'Um, we were three days behind the plan. I basically listed every task and, uh, saw that collecting the data took the most time. In the end we delivered on time.',
    quote: vi ? '“Kết quả là nhóm nộp đúng hạn”' : '“In the end we delivered on time”',

    review: vi ? 'Xem câu nào làm nên đánh giá' : 'See which sentence earned each rating',
    reviewBody: vi
      ? 'Chọn một tiêu chí để thấy câu làm căn cứ cho nó. Câu trích và nhận xét có từ gói Basic.'
      : 'Choose a criterion to see the sentence it rests on. Quotes and comments come with the Basic plan.',
    criteriaTitle: vi ? 'Sáu tiêu chí' : 'Six criteria',
    // Each quote is copied from `answer`. null: nothing in the answer speaks to it.
    criteria: (vi
      ? [
          { name: 'Hiểu vấn đề và bối cảnh', level: 'strong', quote: 'nhóm em bị trễ ba ngày so với kế hoạch', comment: 'Nói rõ chuyện gì xảy ra và trễ bao lâu.' },
          { name: 'Độ chính xác nội dung', level: 'mixed', quote: 'phần thu thập dữ liệu chiếm nhiều thời gian nhất', comment: 'Tìm ra chỗ chậm, chưa nói vì sao nó chậm.' },
          { name: 'Lập luận và bằng chứng', level: 'strong', quote: 'Em liệt kê lại từng việc', comment: 'Xem hết các việc rồi mới kết luận.' },
          { name: 'Giải pháp và khuyến nghị', level: 'mixed', quote: 'Kết quả là nhóm nộp đúng hạn', comment: 'Có kết quả. Thêm một con số thì câu trả lời sẽ chắc hơn.' },
          { name: 'Khả thi và quản trị rủi ro', level: 'weak', quote: null, comment: 'Chưa có câu nào nói sẽ làm gì nếu lại trễ, nên không có gì để trích.' },
          { name: 'Giao tiếp', level: 'strong', quote: 'Dạ, nhóm em bị trễ ba ngày so với kế hoạch. Em liệt kê lại từng việc thì thấy phần thu thập dữ liệu chiếm nhiều thời gian nhất. Kết quả là nhóm nộp đúng hạn.', comment: 'Ba câu, đúng thứ tự: chuyện gì, đã làm gì, kết quả ra sao.' },
        ]
      : [
          { name: 'Problem understanding and context', level: 'strong', quote: 'we were three days behind the plan', comment: 'Says what went wrong and by how much.' },
          { name: 'Domain knowledge and accuracy', level: 'mixed', quote: 'collecting the data took the most time', comment: 'Finds the slow part, but not why it was slow.' },
          { name: 'Reasoning and analysis', level: 'strong', quote: 'I basically listed every task', comment: 'Looks at every task before drawing a conclusion.' },
          { name: 'Solution and recommendation', level: 'mixed', quote: 'In the end we delivered on time', comment: 'There is a result. A number would make the answer stronger.' },
          { name: 'Feasibility and risk', level: 'weak', quote: null, comment: 'No sentence says what happens if it slips again, so there is nothing to quote.' },
          { name: 'Communication', level: 'strong', quote: 'Um, we were three days behind the plan. I basically listed every task and, uh, saw that collecting the data took the most time. In the end we delivered on time.', comment: 'Three sentences in the right order: what happened, what was done, how it ended.' },
        ]
    ) as { name: string; level: 'strong' | 'mixed' | 'weak'; quote: string | null; comment: string }[],
    /** Index in `criteria` of the one the sentence in the hero belongs to. */
    quotedCriterion: 3,

    prepare: (roles: number) => (vi ? `Chọn đúng việc bạn sắp ứng tuyển, trong ${roles} vai trò` : `Pick the job you are applying for, from ${roles} roles`),
    prepareBody: (counts: string) => (vi
      ? `Chọn thêm cấp độ và số câu: ${counts}. Câu hỏi có tiếng Việt và tiếng Anh.`
      : `Then your level and the number of questions: ${counts}. Questions come in Vietnamese and English.`),
    levels: vi ? 'Cấp độ' : 'Levels',

    practise: vi ? 'Nói ra, rồi xem mình nói thế nào' : 'Say it, then see how you said it',
    practiseBody: vi
      ? 'Invera ghi câu trả lời thành chữ và đếm từ đệm. Trả lời xong, bạn có thể nhận thêm một câu hỏi dựa trên chính điều bạn vừa nói.'
      : 'Invera turns the answer into text and counts filler words. After an answer you may get one more question, based on what you just said.',
    followUp: vi ? 'Câu hỏi thêm' : 'Follow-up question',
    followUpSample: vi ? 'Bạn đã bỏ bớt việc nào để kịp hạn?' : 'Which task did you drop to make the deadline?',
    // The words the backend counts as fillers in `answer` (the word lists are in app/api/endpoints/sessions.py).
    fillers: vi ? ['dạ', 'thì', 'là'] : ['um', 'basically', 'uh'],
    indicators: vi
      ? [['Tốc độ nói', '124', 'từ/phút'], ['Từ đệm', '3', 'từ']]
      : [['Pace', '124', 'words/min'], ['Filler words', '3', 'words']],

    data: vi ? 'Giọng nói và video của bạn đi đâu' : 'Where your voice and video go',
    dataBody: vi ? 'Bạn có thể xoá tài khoản trong phần Cài đặt.' : 'You can delete your account in Settings.',
    dataItems: vi
      ? [
          ['Hình từ camera', 'Được phân tích ngay trong trình duyệt và không gửi đi. Chỉ các con số rút ra từ đó, như tỉ lệ nhìn vào camera, được gửi về.'],
          ['Phần âm thanh', 'Được chuyển thành chữ ngay trên máy của bạn. Chỉ khi máy không nghe ra, bản ghi mới được gửi tới máy chủ Invera.'],
          ['Phần chữ', 'Được lưu trong tài khoản của bạn và gửi tới một dịch vụ AI bên ngoài để chấm điểm, cùng các con số từ camera.'],
        ]
      : [
          ['The camera picture', 'It is analysed in your browser and is not sent. Only numbers taken from it are sent, such as how often you looked at the camera.'],
          ['The audio', 'It is turned into text on your own device. Only when your device cannot make out the words is the recording sent to the Invera server.'],
          ['The text', 'It is stored in your account and sent to an outside AI service for scoring, together with the numbers from the camera.'],
        ],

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
    } as Record<string, string[]>,

    faq: vi ? 'Câu hỏi thường gặp' : 'Frequently asked questions',
    faqItems: vi
      ? [
          ['Điểm được chấm thế nào?', 'Một mô hình AI đọc phần chữ của câu trả lời và đánh giá theo sáu tiêu chí, từ hiểu vấn đề đến giao tiếp. Mỗi câu có điểm trên 10. Điểm giúp bạn biết nên tập gì tiếp, không dự đoán kết quả tuyển dụng.'],
          ['Tôi cần chuẩn bị gì?', 'Một trình duyệt có camera và micro. Bạn cần bật camera trước khi ghi câu trả lời.'],
          ['Tôi có thể luyện bằng tiếng Anh không?', 'Có. Bạn chọn tiếng Việt hoặc tiếng Anh khi tạo buổi luyện.'],
        ]
      : [
          ['How is an answer scored?', 'An AI model reads the text of your answer and rates it on six criteria, from understanding the problem to communication. Each answer gets a score out of 10. The score tells you what to practise next. It does not predict a hiring decision.'],
          ['What do I need?', 'A browser with a camera and a microphone. The camera has to be on before you record an answer.'],
          ['Can I practise in English?', 'Yes. You choose Vietnamese or English when you create a session.'],
        ],

    closing: vi ? 'Nói câu trả lời đầu tiên ngay hôm nay' : 'Say your first answer today',
  };
};
