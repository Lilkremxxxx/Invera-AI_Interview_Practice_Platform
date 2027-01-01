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
    feature1:     { vi: 'Câu hỏi phỏng vấn thực tế cho 10+ vị trí', en: 'Real interview questions for 10+ roles' },
    feature2:     { vi: 'Phản hồi AI tức thì có cấu trúc',          en: 'Instant structured AI feedback' },
    feature3:     { vi: 'Theo dõi tiến độ chi tiết',                en: 'Detailed progress tracking' },
    feature4:     { vi: 'Luyện tập bất cứ lúc nào, bất cứ nơi đâu',en: 'Practice anytime, anywhere' },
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
