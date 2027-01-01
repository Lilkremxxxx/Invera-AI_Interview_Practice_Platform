// Dữ liệu mẫu cho ứng dụng phỏng vấn AI

export const sessionMajors = [
  {
    id: 'technology',
    name: { vi: 'Công nghệ', en: 'Technology' },
    description: {
      vi: 'Frontend, backend, data, product, UX.',
      en: 'Frontend, backend, data, product, UX.',
    },
  },
  {
    id: 'finance',
    name: { vi: 'Tài chính', en: 'Finance' },
    description: {
      vi: 'Financial analyst, accountant, auditor, IB analyst.',
      en: 'Financial analyst, accountant, auditor, IB analyst.',
    },
  },
  {
    id: 'business',
    name: { vi: 'Kinh doanh', en: 'Business' },
    description: {
      vi: 'Business analyst, operations, sales, marketing.',
      en: 'Business analyst, operations, sales, marketing.',
    },
  },
];

export const roles = [
  { id: 'frontend', name: { vi: 'Lập trình viên Frontend', en: 'Frontend Developer' }, icon: '💻', major: 'technology' },
  { id: 'backend', name: { vi: 'Lập trình viên Backend', en: 'Backend Developer' }, icon: '⚙️', major: 'technology' },
  { id: 'fullstack', name: { vi: 'Lập trình viên Full Stack', en: 'Full Stack Developer' }, icon: '🔧', major: 'technology' },
  { id: 'data_scientist', name: { vi: 'Nhà khoa học dữ liệu', en: 'Data Scientist' }, icon: '📊', major: 'technology' },
  { id: 'machine_learning_engineer', name: { vi: 'Kỹ sư học máy', en: 'Machine Learning Engineer' }, icon: '🤖', major: 'technology' },
  { id: 'devops_engineer', name: { vi: 'Kỹ sư DevOps', en: 'DevOps Engineer' }, icon: '🚀', major: 'technology' },
  { id: 'product_manager', name: { vi: 'Quản lý sản phẩm', en: 'Product Manager' }, icon: '📋', major: 'technology' },
  { id: 'marketing_manager', name: { vi: 'Quản lý Marketing', en: 'Marketing Manager' }, icon: '📢', major: 'technology' },
  { id: 'sales_representative', name: { vi: 'Nhân viên kinh doanh', en: 'Sales Representative' }, icon: '💼', major: 'technology' },
  { id: 'ux_designer', name: { vi: 'Nhà thiết kế UX', en: 'UX Designer' }, icon: '🎨', major: 'technology' },
  { id: 'financial_analyst', name: { vi: 'Chuyên viên phân tích tài chính', en: 'Financial Analyst' }, icon: '📈', major: 'finance' },
  { id: 'accountant', name: { vi: 'Kế toán', en: 'Accountant' }, icon: '🧾', major: 'finance' },
  { id: 'auditor', name: { vi: 'Kiểm toán viên', en: 'Auditor' }, icon: '📚', major: 'finance' },
  { id: 'investment_banking_analyst', name: { vi: 'Chuyên viên phân tích ngân hàng đầu tư', en: 'Investment Banking Analyst' }, icon: '🏦', major: 'finance' },
  { id: 'business_analyst', name: { vi: 'Business Analyst', en: 'Business Analyst' }, icon: '📌', major: 'business' },
  { id: 'operations_analyst', name: { vi: 'Chuyên viên phân tích vận hành', en: 'Operations Analyst' }, icon: '🧠', major: 'business' },
  { id: 'sales_executive', name: { vi: 'Nhân viên kinh doanh', en: 'Sales Executive' }, icon: '🤝', major: 'business' },
  { id: 'marketing_executive', name: { vi: 'Nhân viên marketing', en: 'Marketing Executive' }, icon: '📣', major: 'business' },
];

export const levels = [
  { id: 'intern', name: { vi: 'Thực tập sinh', en: 'Intern' }, description: { vi: 'Cấp độ đầu vào, học các kiến thức cơ bản', en: 'Entry level, learning the basics' } },
  { id: 'fresher', name: { vi: 'Fresher', en: 'Fresher' }, description: { vi: 'Mới tốt nghiệp hoặc mới bắt đầu đi làm', en: 'Recently graduated or just starting out' } },
  { id: 'junior', name: { vi: 'Junior', en: 'Junior' }, description: { vi: '0-2 năm kinh nghiệm', en: '0-2 years of experience' } },
  { id: 'mid', name: { vi: 'Trung cấp', en: 'Mid-level' }, description: { vi: '2-5 năm kinh nghiệm', en: '2-5 years of experience' } },
  { id: 'senior', name: { vi: 'Senior', en: 'Senior' }, description: { vi: '5+ năm kinh nghiệm', en: '5+ years of experience' } },
];

export const roleLabelMap = Object.fromEntries(
  roles.map((role) => [role.id, role.name]),
) as Record<string, { vi: string; en: string }>;

export const answerModes = [
  { id: 'camera', name: { vi: 'Camera', en: 'Camera' }, icon: '📹', description: { vi: 'Ghi hình câu trả lời của bạn', en: 'Record your answer on camera' } },
  { id: 'live', name: { vi: 'Live session', en: 'Live session' }, icon: '🟢', description: { vi: 'HR agent hỏi trực tiếp, bạn trả lời bằng camera.', en: 'A live HR agent asks the question while you answer on camera.' } },
];

export const questionCounts = [5, 10, 15];

export const timeLimits = [
  { id: 'none', name: { vi: 'Không giới hạn', en: 'No limit' } },
  { id: '5', name: { vi: '5 phút', en: '5 min' } },
  { id: '7', name: { vi: '7 phút', en: '7 min' } },
  { id: '10', name: { vi: '10 phút', en: '10 min' } },
];

export const difficulties = [
  { id: 'easy', name: { vi: 'Dễ', en: 'Easy' }, color: 'success' },
  { id: 'medium', name: { vi: 'Trung bình', en: 'Medium' }, color: 'warning' },
  { id: 'hard', name: { vi: 'Khó', en: 'Hard' }, color: 'destructive' },
];

export const sampleQuestions = [
  {
    id: 1,
    text: "Hãy kể về bản thân bạn và lý do bạn quan tâm đến vị trí này.",
    category: 'Hành vi',
    difficulty: 'easy',
  },
  {
    id: 2,
    text: "Mô tả một dự án thách thức mà bạn đã làm việc và cách bạn vượt qua các trở ngại.",
    category: 'Hành vi',
    difficulty: 'medium',
  },
  {
    id: 3,
    text: "Giải thích sự khác biệt giữa REST và GraphQL API. Khi nào bạn sẽ chọn cái này thay vì cái kia?",
    category: 'Kỹ thuật',
    difficulty: 'medium',
  },
  {
    id: 4,
    text: "Bạn sẽ tối ưu hóa hiệu suất của một ứng dụng web tải chậm như thế nào?",
    category: 'Kỹ thuật',
    difficulty: 'hard',
  },
  {
    id: 5,
    text: "Mô tả kinh nghiệm của bạn với các hệ thống kiểm soát phiên bản như Git.",
    category: 'Kỹ thuật',
    difficulty: 'easy',
  },
  {
    id: 6,
    text: "Bạn xử lý bất đồng với các thành viên trong nhóm về quyết định kỹ thuật như thế nào?",
    category: 'Hành vi',
    difficulty: 'medium',
  },
  {
    id: 7,
    text: "Hướng dẫn tôi cách tiếp cận của bạn để gỡ lỗi một vấn đề phức tạp trong sản xuất.",
    category: 'Kỹ thuật',
    difficulty: 'hard',
  },
  {
    id: 8,
    text: "Kinh nghiệm của bạn với các phương pháp agile là gì? Bạn quản lý quy trình làm việc của mình như thế nào?",
    category: 'Quy trình',
    difficulty: 'easy',
  },
  {
    id: 9,
    text: "Thiết kế một hệ thống có thể xử lý hàng triệu người dùng đồng thời. Những cân nhắc chính là gì?",
    category: 'Thiết kế hệ thống',
    difficulty: 'hard',
  },
  {
    id: 10,
    text: "Bạn thấy mình ở đâu trong 5 năm tới? Vị trí này phù hợp với mục tiêu nghề nghiệp của bạn như thế nào?",
    category: 'Hành vi',
    difficulty: 'easy',
  },
];

export const pricingPlans = [
  {
    id: 'free',
    name: 'Free',
    icon: '🎤',
    priceMonth: 0,
    priceYear: 0,
    sessionsPerMonth: 1,
    tokensPerSession: 7800,
    extraSessionMonth: 35000,
    extraSessionYear: null,
    description: 'Thử nghiệm nền tảng trước khi trả phí.',
    targetUsers: [
      'Muốn trải nghiệm trước khi trả tiền',
      'Chỉ cần một bài phỏng vấn thử',
      'Đang tìm hiểu vai trò hoặc cấp độ mới',
    ],
    features: [
      '1 phiên duy nhất',
      '1 vai trò / 1 cấp độ',
      'Phỏng vấn AI giọng nói cơ bản',
      'Chấm điểm rubric cơ bản',
      'Báo cáo tóm tắt ngắn',
    ],
    cta: 'Bắt đầu miễn phí',
    popular: false,
  },
  {
    id: 'basic',
    name: 'Basic',
    icon: '👑',
    priceMonth: 99000,
    priceYear: 799000,
    sessionsPerMonth: 5,
    tokensPerSession: 7800,
    extraSessionMonth: 35000,
    extraSessionYear: 28000,
    description: 'Luyện tập linh hoạt theo từng phiên.',
    targetUsers: [
      'Thích trả tiền theo phiên, không cam kết dài hạn',
      'Đang chuẩn bị cho một cuộc phỏng vấn sắp tới',
      'Cần phản hồi nhanh về cấu trúc và câu trả lời',
      'Muốn luyện tập linh hoạt theo nhu cầu',
    ],
    features: [
      'Phỏng vấn AI giọng nói (chọn vai trò & cấp độ)',
      'Câu hỏi hành vi + kỹ thuật',
      'Chấm điểm theo rubric',
      'Báo cáo tóm tắt phiên',
      'Lịch sử 30 ngày',
      'So sánh điểm giữa các phiên',
    ],
    cta: 'Chọn Basic',
    popular: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    icon: '👑',
    priceMonth: 199000,
    priceYear: 1799000,
    sessionsPerMonth: 8,
    tokensPerSession: 10800,
    extraSessionMonth: 30000,
    extraSessionYear: 28000,
    description: 'Cải thiện có hệ thống với phân tích nâng cao.',
    targetUsers: [
      'Đang ứng tuyển nhiều công ty cùng lúc',
      'Muốn cải thiện đo lường được theo thời gian',
      'Cần phân tích chi tiết và theo dõi hiệu suất',
      'Luyện tập vài lần mỗi tuần',
    ],
    features: [
      'Lịch sử phiên không giới hạn',
      'Phân tích hiệu suất chi tiết',
      'Bảng theo dõi tiến độ',
      'Phản hồi có cấu trúc nâng cao',
      'Xuất báo cáo PDF',
      'AI điều chỉnh độ khó',
      'Bộ câu hỏi theo công ty',
    ],
    cta: 'Chọn Pro',
    popular: true,
  },
  {
    id: 'premium',
    name: 'Premium',
    icon: '👑',
    priceMonth: 299000,
    priceYear: 2799000,
    sessionsPerMonth: 12,
    tokensPerSession: 10800,
    extraSessionMonth: 28000,
    extraSessionYear: 28000,
    description: 'Hỗ trợ tối đa với AI + mentor thực để sẵn sàng phỏng vấn.',
    targetUsers: [
      'Đang nhắm đến vai trò senior hoặc cạnh tranh cao',
      'Muốn phản hồi thời gian thực từ mentor',
      'Cần chiến lược cá nhân hóa dựa trên CV',
      'Muốn tỷ lệ sẵn sàng phỏng vấn cao nhất',
    ],
    features: [
      'Chế độ phỏng vấn kết hợp (AI + mentor)',
      'Mentor quan sát và can thiệp khi cần',
      'Phản hồi định tính thời gian thực',
      'Chiến lược cải thiện cá nhân hóa',
      'Tùy chỉnh câu hỏi theo CV',
      'Đánh giá sẵn sàng phỏng vấn',
      'Lên lịch ưu tiên',
    ],
    cta: 'Chọn Premium',
    popular: false,
  },
];
