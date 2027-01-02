import { createContext, useContext, useEffect, useState, ReactNode } from 'react';

export type Language = 'vi' | 'en';

// ─── Translation dictionary ────────────────────────────────────────────────
export const translations = {
  // ── Navbar ──────────────────────────────────────────────────────────────
  nav: {
    features:    { vi: 'Tính năng',           en: 'Features' },
    pricing:     { vi: 'Bảng giá',            en: 'Pricing' },
    faq:         { vi: 'Câu hỏi thường gặp',  en: 'FAQ' },
    login:       { vi: 'Đăng nhập',           en: 'Log in' },
  },

  // ── Hero ────────────────────────────────────────────────────────────────
  hero: {
    badge:       { vi: 'Luyện tập phỏng vấn với AI', en: 'AI-Powered Interview Practice' },
    headline1:   { vi: 'Chinh phục buổi phỏng vấn', en: 'Ace your next' },
    headline2:   { vi: 'tiếp theo với', en: 'interview with' },
    headline3:   { vi: 'công nghệ AI', en: 'AI technology' },
    headline4:   { vi: 'tiên tiến', en: 'that works' },
    description: {
      vi: 'Nhận phản hồi cá nhân hóa, theo dõi tiến độ và xây dựng sự tự tin với các buổi phỏng vấn mô phỏng thực tế phù hợp với vị trí mục tiêu của bạn.',
      en: 'Get personalized feedback, track your progress, and build confidence with realistic mock interviews tailored to your target role.',
    },
    ctaPrimary:  { vi: 'Bắt đầu luyện tập miễn phí', en: 'Start practicing for free' },
    ctaDemo:     { vi: 'Xem demo', en: 'Watch demo' },
    stat1:       { vi: '18 vị trí công việc', en: '18 job roles' },
    stat2:       { vi: '5 cấp độ kinh nghiệm', en: '5 experience levels' },
    stat3:       { vi: 'Tiếng Việt và tiếng Anh', en: 'Vietnamese and English' },
    mockRole:    { vi: 'Người phỏng vấn AI', en: 'AI Interviewer' },
    mockType:    { vi: 'Phỏng vấn kỹ thuật', en: 'Technical Interview' },
    mockQ:       {
      vi: '"Bạn có thể giải thích sự khác biệt giữa REST và GraphQL API không? Khi nào bạn sẽ chọn cái này thay vì cái kia?"',
      en: '"Can you explain the difference between REST and GraphQL APIs? When would you choose one over the other?"',
    },
    mockAnswer:  { vi: 'Câu trả lời của bạn', en: 'Your answer' },
    mockCount:   { vi: 'Câu hỏi 3/10', en: 'Question 3/10' },
    mockPlaceholder: { vi: 'Nói câu trả lời của bạn...', en: 'Speak your answer...' },
    mockSubmit:  { vi: 'Gửi câu trả lời', en: 'Submit answer' },
  },

  // ── PainPoints ──────────────────────────────────────────────────────────
  pain: {
    sectionTitle: { vi: 'Tại sao luyện tập phỏng vấn quan trọng', en: 'Why interview practice matters' },
    sectionDesc:  {
      vi: 'Thị trường việc làm rất cạnh tranh. Đừng để việc thiếu chuẩn bị cản trở bạn.',
      en: 'The job market is competitive. Don\'t let lack of preparation hold you back.',
    },
    items: [
      {
        title: { vi: 'Chưa chuẩn bị cho câu hỏi khó', en: 'Unprepared for tough questions' },
        desc:  {
          vi: 'Phỏng vấn thực tế luôn có những câu hỏi bất ngờ. Không có sự luyện tập, ngay cả ứng viên giỏi cũng có thể vấp ngã.',
          en: 'Real interviews always have unexpected questions. Without practice, even strong candidates can stumble.',
        },
      },
      {
        title: { vi: 'Không có thời gian cho phỏng vấn thử', en: 'No time for mock interviews' },
        desc:  {
          vi: 'Việc sắp xếp phỏng vấn thử với bạn bè hoặc người hướng dẫn rất khó. Bạn cần luyện tập phù hợp với lịch trình của mình.',
          en: 'Scheduling mock interviews with friends or coaches is difficult. You need practice that fits your schedule.',
        },
      },
      {
        title: { vi: 'Không có phản hồi', en: 'No structured feedback' },
        desc:  {
          vi: 'Làm sao bạn biết mình đang tiến bộ? Không có phản hồi có cấu trúc, bạn đang luyện tập mù quáng.',
          en: 'How do you know you\'re improving? Without structured feedback, you\'re practicing blind.',
        },
      },
    ],
  },

  // ── HowItWorks ──────────────────────────────────────────────────────────
  how: {
    badge:  { vi: 'Quy trình đơn giản', en: 'Simple process' },
    title:  { vi: 'Cách thức hoạt động', en: 'How it works' },
    desc:   { vi: 'Bắt đầu trong vài phút. Luyện tập nhiều như bạn cần để cảm thấy tự tin.', en: 'Get started in minutes. Practice as much as you need to feel confident.' },
    steps: [
      {
        title: { vi: 'Chọn vị trí của bạn', en: 'Choose your role' },
        desc:  { vi: 'Chọn từ 18 vị trí công việc và cấp độ kinh nghiệm. Nhận câu hỏi phù hợp với vị trí mục tiêu của bạn.', en: 'Select from 18 job roles and experience levels. Get questions tailored to your target position.' },
      },
      {
        title: { vi: 'Luyện tập trả lời', en: 'Practice answering' },
        desc:  { vi: 'Trả lời bằng giọng nói, có hoặc không bật camera. Người phỏng vấn AI hỏi từng câu như buổi thật.', en: 'Answer out loud, with or without a camera. The AI interviewer asks one question at a time, like the real thing.' },
      },
      {
        title: { vi: 'Nhận phản hồi & Cải thiện', en: 'Get feedback & improve' },
        desc:  { vi: 'Nhận phản hồi có cấu trúc cho từng câu. Theo dõi tiến độ theo thời gian và thấy sự cải thiện.', en: 'Get structured feedback on every answer. Track progress over time and see real improvement.' },
      },
    ],
  },

  // ── Features ────────────────────────────────────────────────────────────
  features: {
    badge:  { vi: 'Tính năng', en: 'Features' },
    title:  { vi: 'Mọi thứ bạn cần để chuẩn bị', en: 'Everything you need to prepare' },
    desc:   { vi: 'Công cụ và tính năng toàn diện để giúp bạn thành công trong các cuộc phỏng vấn.', en: 'Comprehensive tools and features designed to help you succeed in interviews.' },
    optional: { vi: 'Tùy chọn', en: 'Optional' },
    items: [
      {
        title: { vi: 'Câu hỏi theo vị trí', en: 'Role-specific questions' },
        desc:  { vi: 'Bộ câu hỏi được tuyển chọn cho Frontend, Backend, Data Science, Product, Marketing, Tài chính và Kinh doanh.', en: 'Curated question sets for Frontend, Backend, Data Science, Product, Marketing, Finance and Business.' },
        highlights: [
          { vi: '18 vị trí công việc', en: '18 job roles' },
          { vi: 'Nhiều cấp độ kinh nghiệm', en: 'Multiple experience levels' },
          { vi: 'Chuyên biệt theo ngành', en: 'Industry-specific' },
        ],
      },
      {
        title: { vi: 'Nhiều chế độ trả lời', en: 'Multiple answer modes' },
        desc:  { vi: 'Luyện tập theo cách của bạn: chỉ dùng giọng nói, bật camera hoặc vào Live session.', en: 'Practice your way: voice only, with the camera on, or in a Live session.' },
        highlights: [
          { vi: 'Chỉ giọng nói', en: 'Voice only' },
          { vi: 'Dùng camera', en: 'Camera mode' },
          { vi: 'Live session (gói Pro)', en: 'Live session (Pro plan)' },
        ],
      },
      {
        title: { vi: 'Phản hồi có cấu trúc', en: 'Structured feedback' },
        desc:  { vi: 'Mỗi câu có điểm trên 10 và mức đánh giá theo sáu tiêu chí, từ hiểu vấn đề đến giao tiếp.', en: 'Each answer gets a score out of 10 and a level on six criteria, from understanding the problem to communication.' },
        highlights: [
          { vi: 'Phân tích điểm số', en: 'Score breakdown' },
          { vi: 'Xác định điểm mạnh', en: 'Strength identification' },
          { vi: 'Gợi ý cải thiện', en: 'Improvement tips' },
        ],
      },
      {
        title: { vi: 'Theo dõi tiến độ', en: 'Progress tracking' },
        desc:  { vi: 'Xem sự cải thiện của bạn theo thời gian với phân tích chi tiết và lịch sử phiên.', en: 'See your improvement over time with detailed analytics and session history.' },
        highlights: [
          { vi: 'Biểu đồ trực quan', en: 'Visual charts' },
          { vi: 'Lịch sử phiên', en: 'Session history' },
          { vi: 'So sánh giữa các buổi', en: 'Session comparison' },
        ],
      },
      {
        title: { vi: 'Giọng nói thành văn bản', en: 'Speech to text' },
        desc: { vi: 'Câu trả lời được chuyển thành chữ ngay trên máy của bạn, rồi bạn đọc lại lời mình.', en: 'Your answer is turned into text on your own device, and you can read back what you said.' },
        highlights: [
          { vi: 'Chạy trong trình duyệt', en: 'Runs in your browser' },
          { vi: 'Tiếng Việt và tiếng Anh', en: 'Vietnamese and English' },
          { vi: 'Nghe câu hỏi được đọc to', en: 'Questions read aloud' },
        ],
      },
      {
        title: { vi: 'Phân tích biểu cảm', en: 'Expression analysis' },
        desc:  { vi: 'Nhận thông tin chi tiết về giao tiếp phi ngôn ngữ của bạn khi bạn bật camera. Hình được phân tích ngay trong trình duyệt và không gửi đi.', en: 'Get insights into your non-verbal communication when your camera is on. The picture is analysed in your browser and is not sent.' },
        highlights: [
          { vi: 'Giao tiếp bằng mắt', en: 'Eye contact' },
          { vi: 'Biểu cảm khuôn mặt', en: 'Facial expressions' },
          { vi: 'Tư thế', en: 'Posture' },
        ],
        optional: true,
      },
    ],
  },

  // ── FAQ ─────────────────────────────────────────────────────────────────
  faq: {
    badge:  { vi: 'Câu hỏi thường gặp', en: 'FAQ' },
    title:  { vi: 'Câu hỏi thường gặp', en: 'Frequently Asked Questions' },
    desc:   { vi: 'Có câu hỏi? Chúng tôi có câu trả lời.', en: 'Have questions? We have answers.' },
    items: [
      {
        q: { vi: 'Phản hồi AI hoạt động như thế nào?', en: 'How does the AI feedback work?' },
        a: {
          vi: 'Một mô hình AI đọc phần chữ của câu trả lời và đánh giá theo sáu tiêu chí, từ hiểu vấn đề đến giao tiếp. Mỗi câu có điểm trên 10. Điểm giúp bạn biết nên tập gì tiếp, không dự đoán kết quả tuyển dụng.',
          en: 'An AI model reads the text of your answer and rates it on six criteria, from understanding the problem to communication. Each answer gets a score out of 10. The score tells you what to practise next. It does not predict a hiring decision.',
        },
      },
      {
        q: { vi: 'Tôi không có camera, có luyện được không?', en: 'Can I practise without a camera?' },
        a: {
          vi: 'Được. Khi tạo phiên, chọn chế độ Giọng nói. Bạn chỉ cần micro, và Invera không xin quyền dùng camera.',
          en: 'Yes. Choose Voice when you create a session. You only need a microphone, and Invera does not ask for the camera.',
        },
      },
      {
        q: { vi: 'Giọng nói và video của tôi đi đâu?', en: 'Where do my voice and video go?' },
        a: {
          vi: 'Hình từ camera được phân tích ngay trong trình duyệt và không gửi đi. Giọng nói được chuyển thành chữ trên máy của bạn; chỉ khi máy không nghe ra hoặc chưa tải xong công cụ nhận dạng, bản ghi mới được gửi tới máy chủ Invera. Phần chữ được lưu trong tài khoản của bạn và gửi tới một dịch vụ AI bên ngoài để chấm điểm.',
          en: 'The camera picture is analysed in your browser and is not sent. Your voice is turned into text on your device; the recording is sent to the Invera server only when your device cannot make out the words or is still downloading the speech model. The text is stored in your account and sent to an outside AI service for scoring.',
        },
      },
      {
        q: { vi: 'Tôi có thể luyện bằng tiếng Anh không?', en: 'Can I practise in English?' },
        a: {
          vi: 'Có. Bạn chọn tiếng Việt hoặc tiếng Anh khi tạo phiên.',
          en: 'Yes. You choose Vietnamese or English when you create a session.',
        },
      },
    ],
  },

  // ── CTA ─────────────────────────────────────────────────────────────────
  cta: {
    badge:  { vi: 'Bắt đầu hành trình của bạn hôm nay', en: 'Start your journey today' },
    title:  { vi: 'Sẵn sàng chinh phục buổi phỏng vấn tiếp theo?', en: 'Ready to ace your next interview?' },
    desc: { vi: 'Tài khoản mới có một buổi dùng thử miễn phí.', en: 'A new account comes with one free trial session.' },
    button: { vi: 'Bắt đầu miễn phí', en: 'Start for free' },
  },

  // ── Footer ──────────────────────────────────────────────────────────────
  footer: {
    tagline:  { vi: 'Luyện trả lời phỏng vấn bằng giọng nói, rồi xem lại từng câu.', en: 'Practise interview answers out loud, then review each one.' },
    product:  { vi: 'Sản phẩm',           en: 'Product' },
    features: { vi: 'Tính năng',          en: 'Features' },
    pricing:  { vi: 'Bảng giá',           en: 'Pricing' },
    faq:      { vi: 'Câu hỏi thường gặp', en: 'FAQ' },
    company:  { vi: 'Công ty',            en: 'Company' },
    about:    { vi: 'Về chúng tôi',       en: 'About us' },
    contact:  { vi: 'Liên hệ',            en: 'Contact' },
    privacy:  { vi: 'Chính sách bảo mật', en: 'Privacy policy' },
    terms:    { vi: 'Điều khoản dịch vụ', en: 'Terms of service' },
    copyright:{ vi: 'Tất cả quyền được bảo lưu.', en: 'All rights reserved.' },
  },

  // ── Sidebar ─────────────────────────────────────────────────────────────
  sidebar: {
    dashboard:  { vi: 'Bảng điều khiển', en: 'Dashboard' },
    newSession:  { vi: 'Phiên mới',       en: 'New session' },
    sessions:   { vi: 'Phiên',           en: 'Sessions' },
    qna:        { vi: 'Hỏi đáp AI',      en: 'QnA' },
    profile:    { vi: 'Hồ sơ',           en: 'Profile' },
    settings:   { vi: 'Cài đặt',         en: 'Settings' },
    user:       { vi: 'Người dùng',      en: 'User' },
    proPlan:    { vi: 'Gói Pro',          en: 'Pro plan' },
    logout:     { vi: 'Đăng xuất',       en: 'Log out' },
    expand:     { vi: 'Mở rộng thanh bên', en: 'Expand sidebar' },
    collapse:   { vi: 'Thu gọn thanh bên', en: 'Collapse sidebar' },
    openMenu:   { vi: 'Mở menu',         en: 'Open menu' },
    menu:       { vi: 'Menu',            en: 'Menu' },
  },

  // ── Interviewer orb ─────────────────────────────────────────────────────
  orb: {
    label:      { vi: 'Người phỏng vấn', en: 'Interviewer' },
    idle:       { vi: 'đang chờ',        en: 'waiting' },
    listening:  { vi: 'đang nghe',       en: 'listening' },
    thinking:   { vi: 'đang suy nghĩ',   en: 'thinking' },
    speaking:   { vi: 'đang nói',        en: 'speaking' },
  },

  // ── Dashboard page ──────────────────────────────────────────────────────
  dashboard: {
    title:        { vi: 'Bảng điều khiển',    en: 'Dashboard' },
    welcome:      { vi: 'Chào mừng trở lại! Sẵn sàng luyện tập?', en: 'Welcome back! Ready to practice?' },
    newSession:   { vi: 'Tạo phiên mới',      en: 'New session' },
    totalSessions:{ vi: 'Tổng số phiên',      en: 'Total sessions' },
    avgScore:     { vi: 'Điểm trung bình',    en: 'Average score' },
    vsPrevMonth:  { vi: 'so với tháng trước', en: 'vs last month' },
    streak:       { vi: 'Chuỗi luyện tập',   en: 'Practice streak' },
    days:         { vi: 'ngày',               en: 'days' },
    questionsAnswered: { vi: 'Câu hỏi đã trả lời', en: 'Questions answered' },
    progressTime: { vi: 'Tiến độ theo thời gian', en: 'Progress over time' },
    days7:        { vi: '7 ngày',             en: '7 days' },
    days30:       { vi: '30 ngày',            en: '30 days' },
    days90:       { vi: '90 ngày',            en: '90 days' },
    score:        { vi: 'Điểm',              en: 'Score' },
    recentSessions: { vi: 'Phiên gần đây',   en: 'Recent sessions' },
    viewAll:      { vi: 'Xem tất cả',        en: 'View all' },
    role:         { vi: 'Vai trò',           en: 'Role' },
    level:        { vi: 'Cấp độ',           en: 'Level' },
    date:         { vi: 'Ngày',             en: 'Date' },
    scoreLabel:   { vi: 'Điểm',             en: 'Score' },
    mode:         { vi: 'Chế độ',           en: 'Mode' },
    duration:     { vi: 'Thời lượng',       en: 'Duration' },
    questions:    { vi: 'câu hỏi',          en: 'questions' },
    noSessions:   { vi: 'Chưa có phiên nào. Hãy bắt đầu!', en: 'No sessions yet. Get started!' },
  },

  // ── Sessions page ────────────────────────────────────────────────────────
  sessions: {
    title:        { vi: 'Lịch sử',                                  en: 'Sessions' },
    subtitle:     { vi: 'Xem và quản lý các phiên luyện tập của bạn', en: 'View and manage your practice sessions' },
    exportAll:    { vi: 'Xuất tất cả',                             en: 'Export all' },
    searchPlaceholder: { vi: 'Tìm kiếm theo vị trí...',           en: 'Search by role...' },
    all:          { vi: 'Tất cả',                                  en: 'All' },
    text:         { vi: 'Văn bản',                                 en: 'Text' },
    camera:      { vi: 'Camera',                                  en: 'Camera' },
    video:        { vi: 'Video',                                   en: 'Video' },
    historyTitle: { vi: 'Lịch sử luyện tập',                      en: 'Practice history' },
    noFound:      { vi: 'Không tìm thấy phiên nào',               en: 'No sessions found' },
    adjustFilter: { vi: 'Thử điều chỉnh bộ lọc của bạn',         en: 'Try adjusting your filters' },
    getStarted:   { vi: 'Bắt đầu phiên luyện tập đầu tiên của bạn', en: 'Start your first practice session' },
    newSession:   { vi: 'Tạo phiên mới',                          en: 'New session' },
    questions:    { vi: 'câu hỏi',                                en: 'questions' },
  },

  // ── Profile page ─────────────────────────────────────────────────────────
  profile: {
    title:            { vi: 'Hồ sơ',                               en: 'Profile' },
    subtitle:         { vi: 'Quản lý hồ sơ và mục tiêu nghề nghiệp của bạn', en: 'Manage your profile and career goals' },
    personalInfo:     { vi: 'Thông tin cá nhân',                   en: 'Personal information' },
    uploadPhoto:      { vi: 'Tải ảnh lên',                         en: 'Upload photo' },
    fullName:         { vi: 'Họ và tên',                           en: 'Full name' },
    email:            { vi: 'Email',                               en: 'Email' },
    careerGoals:      { vi: 'Mục tiêu nghề nghiệp',               en: 'Career goals' },
    targetRole:       { vi: 'Vị trí mục tiêu',                    en: 'Target role' },
    careerDesc:       { vi: 'Mô tả mục tiêu nghề nghiệp',         en: 'Career goal description' },
    careerPlaceholder:{ vi: 'Mô tả mục tiêu nghề nghiệp và những gì bạn muốn đạt được...', en: 'Describe your career goals and what you want to achieve...' },
    cvTitle:          { vi: 'Sơ yếu lý lịch / CV',               en: 'Resume / CV' },
    uploadResume:     { vi: 'Tải lên sơ yếu lý lịch của bạn',    en: 'Upload your resume' },
    fileTypes:        { vi: 'PDF, DOC hoặc DOCX tối đa 10MB',     en: 'PDF, DOC or DOCX up to 10MB' },
    chooseFile:       { vi: 'Chọn tệp',                           en: 'Choose file' },
    saveChanges:      { vi: 'Lưu thay đổi',                       en: 'Save changes' },
  },

  // ── NewSession page ──────────────────────────────────────────────────────
  newSession: {
    title:            { vi: 'Tạo phiên mới',                      en: 'Create New Session' },
    subtitle:         { vi: 'Thiết lập phiên luyện tập phỏng vấn của bạn', en: 'Set up your interview practice session' },
    stepRole:         { vi: 'Chọn vai trò',                       en: 'Choose Role' },
    stepLevel:        { vi: 'Chọn cấp độ',                       en: 'Select Level' },
    stepOptions:      { vi: 'Tùy chọn',                           en: 'Options' },
    chooseRole:       { vi: 'Chọn vai trò mục tiêu',             en: 'Choose Your Target Role' },
    searchRoles:      { vi: 'Tìm kiếm vai trò...',               en: 'Search roles...' },
    selectLevel:      { vi: 'Chọn cấp độ kinh nghiệm',           en: 'Select Experience Level' },
    configOptions:    { vi: 'Cấu hình tùy chọn',                 en: 'Configure Options' },
    numQuestions:     { vi: 'Số câu hỏi',                        en: 'Number of Questions' },
    timeLimit:        { vi: 'Giới hạn thời gian',                en: 'Time Limit' },
    answerMode:       { vi: 'Chế độ trả lời',                    en: 'Answer Mode' },
    difficulty:       { vi: 'Độ khó',                            en: 'Difficulty' },
    sessionSummary:   { vi: 'Tóm tắt phiên',                     en: 'Session Summary' },
    role:             { vi: 'Vai trò',                            en: 'Role' },
    level:            { vi: 'Cấp độ',                            en: 'Level' },
    questions:        { vi: 'Câu hỏi',                           en: 'Questions' },
    answerModeLabel:  { vi: 'Chế độ trả lời',                    en: 'Answer Mode' },
    difficultyLabel:  { vi: 'Độ khó',                            en: 'Difficulty' },
    notSelected:      { vi: 'Chưa chọn',                         en: 'Not selected' },
    back:             { vi: 'Quay lại',                           en: 'Back' },
    next:             { vi: 'Tiếp theo',                          en: 'Next' },
    startInterview:   { vi: 'Bắt đầu phỏng vấn',                en: 'Start Interview' },
  },

  // ── Login / Signup ──────────────────────────────────────────────────────
  login: {
    welcome:      { vi: 'Chào mừng trở lại',                en: 'Welcome back' },
    subtitle:     { vi: 'Nhập thông tin đăng nhập để truy cập tài khoản của bạn', en: 'Enter your credentials to access your account' },
    email:        { vi: 'Email',                             en: 'Email' },
    password:     { vi: 'Mật khẩu',                         en: 'Password' },
    forgot:       { vi: 'Quên mật khẩu?',                   en: 'Forgot password?' },
    submit:       { vi: 'Đăng nhập',                        en: 'Log in' },
    submitting:   { vi: 'Đang đăng nhập...',                en: 'Logging in...' },
    noAccount:    { vi: 'Chưa có tài khoản?',               en: "Don't have an account?" },
    signupLink:   { vi: 'Đăng ký',                          en: 'Sign up' },
    hidePassword: { vi: 'Ẩn mật khẩu',                     en: 'Hide password' },
    showPassword: { vi: 'Hiện mật khẩu',                   en: 'Show password' },
    panelTitle:   { vi: 'Cải thiện kỹ năng phỏng vấn của bạn', en: 'Improve your interview skills' },
    panelSub:     { vi: 'Nói câu trả lời, đọc lại lời mình và xem điểm từng câu.', en: 'Say your answer, read it back, and see a score for each one.' },
    error:        { vi: 'Email hoặc mật khẩu không đúng. Vui lòng thử lại.', en: 'Incorrect email or password. Please try again.' },
  },

  signup: {
    title:        { vi: 'Tạo tài khoản',             en: 'Create account' },
    subtitle:     { vi: 'Bắt đầu hành trình luyện tập phỏng vấn của bạn', en: 'Start your interview practice journey' },
    name:         { vi: 'Họ và tên',                  en: 'Full name' },
    email:        { vi: 'Email',                      en: 'Email' },
    password:     { vi: 'Mật khẩu',                  en: 'Password' },
    confirm:      { vi: 'Xác nhận mật khẩu',         en: 'Confirm password' },
    terms:        { vi: 'Tôi đồng ý với',             en: 'I agree to the' },
    termsLink:    { vi: 'Điều khoản dịch vụ',        en: 'Terms of Service' },
    and:          { vi: 'và',                         en: 'and' },
    privacyLink:  { vi: 'Chính sách bảo mật',        en: 'Privacy Policy' },
    submit:       { vi: 'Tạo tài khoản',             en: 'Create account' },
    submitting:   { vi: 'Đang tạo tài khoản...',     en: 'Creating account...' },
    hasAccount:   { vi: 'Đã có tài khoản?',          en: 'Already have an account?' },
    loginLink:    { vi: 'Đăng nhập',                 en: 'Log in' },
    errorEmail:   { vi: 'Email này đã được sử dụng. Vui lòng dùng email khác.', en: 'This email is already in use. Please use a different email.' },
    error:        { vi: 'Có lỗi xảy ra khi tạo tài khoản. Vui lòng thử lại.', en: 'An error occurred while creating your account. Please try again.' },
  },

  verifyEmail: {
    title:        { vi: 'Xác thực email', en: 'Verify your email' },
    instruction:  { vi: 'Chúng tôi đã tạo tài khoản cho bạn. Hãy nhập mã xác thực 6 số được gửi đến email để tiếp tục.', en: 'We created your account. Enter the 6-digit verification code sent to your email to continue.' },
    panelTitle:   { vi: 'Chỉ còn một bước nữa', en: 'One more step' },
    panelSubtitle:{ vi: 'Xác thực email giúp bảo vệ tài khoản của bạn và kích hoạt đăng nhập bình thường.', en: 'Email verification protects your account and activates normal sign-in.' },
    email:        { vi: 'Email', en: 'Email' },
    code:         { vi: 'Mã xác thực', en: 'Verification code' },
    submit:       { vi: 'Xác thực và đăng nhập', en: 'Verify and continue' },
    submitting:   { vi: 'Đang xác thực...', en: 'Verifying...' },
    resend:       { vi: 'Gửi lại mã', en: 'Resend code' },
    resending:    { vi: 'Đang gửi lại...', en: 'Resending...' },
    resendError:  { vi: 'Không thể gửi lại mã lúc này. Vui lòng thử lại.', en: 'Unable to resend the code right now. Please try again.' },
    error:        { vi: 'Không thể xác thực email. Vui lòng thử lại.', en: 'Unable to verify your email. Please try again.' },
    haveAccount:  { vi: 'Đã có tài khoản?', en: 'Already have an account?' },
    login:        { vi: 'Đăng nhập', en: 'Log in' },
  },

  // ── Settings ────────────────────────────────────────────────────────────
  settings: {
    title:           { vi: 'Cài đặt',                      en: 'Settings' },
    subtitle:        { vi: 'Quản lý tùy chọn ứng dụng của bạn', en: 'Manage your application preferences' },
    language:        { vi: 'Ngôn ngữ',                     en: 'Language' },
    languageDesc:    { vi: 'Chọn ngôn ngữ ưa thích của bạn', en: 'Choose your preferred language' },
    audio:           { vi: 'Cài đặt âm thanh',             en: 'Audio settings' },
    audioDesc:       { vi: 'Cấu hình chuyển văn bản thành giọng nói và phản hồi âm thanh', en: 'Configure text-to-speech and audio feedback' },
    tts:             { vi: 'Chuyển văn bản thành giọng nói', en: 'Text-to-speech' },
    ttsDesc:         { vi: 'Nghe phản hồi được đọc to cho bạn', en: 'Hear feedback read aloud to you' },
    appearance:      { vi: 'Giao diện',                    en: 'Appearance' },
    appearanceDesc:  { vi: 'Tùy chỉnh giao diện và cảm giác', en: 'Customize the look and feel' },
    darkMode:        { vi: 'Chế độ tối',                   en: 'Dark mode' },
    darkModeDesc:    { vi: 'Sử dụng giao diện tối cho ứng dụng', en: 'Use dark theme for the application' },
    darkModeLocked:  { vi: 'Chỉ khả dụng cho người dùng đã đăng nhập', en: 'Only available for logged-in users' },
    loginToChange:   { vi: 'Đăng nhập để thay đổi chủ đề', en: 'Log in to change the theme' },
    privacy:         { vi: 'Quyền riêng tư',               en: 'Privacy' },
    privacyDesc:     { vi: 'Kiểm soát dữ liệu và cài đặt quyền riêng tư của bạn', en: 'Control your data and privacy settings' },
    dataSharing:     { vi: 'Chia sẻ dữ liệu ẩn danh',     en: 'Anonymous data sharing' },
    dataSharingDesc: { vi: 'Giúp cải thiện AI của chúng tôi bằng cách chia sẻ dữ liệu luyện tập ẩn danh', en: 'Help improve our AI by sharing anonymous practice data' },
    deleteData:      { vi: 'Xóa tất cả dữ liệu của tôi',  en: 'Delete all my data' },
    save:            { vi: 'Lưu cài đặt',                  en: 'Save settings' },
  },
} as const;

// ─── Context ───────────────────────────────────────────────────────────────
interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (section: keyof typeof translations, key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    return (localStorage.getItem('invera-language') as Language) || 'vi';
  });

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const handleSetLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem('invera-language', lang);
  };

  const t = (section: keyof typeof translations, key: string): string => {
    const sectionData = translations[section] as Record<string, Record<Language, string>>;
    return sectionData?.[key]?.[language] ?? key;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error('useLanguage must be used within a LanguageProvider');
  return ctx;
}
