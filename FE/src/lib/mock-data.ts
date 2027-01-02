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
  { id: 'voice', name: { vi: 'Giọng nói', en: 'Voice' }, icon: '🎤', description: { vi: 'Chỉ cần micro, không cần camera', en: 'Microphone only, no camera needed' } },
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
    priceMonth: 0,
    priceYear: 0,
    sessionsPerMonth: 1,
    popular: false,
  },
  {
    id: 'basic',
    name: 'Basic',
    priceMonth: 99000,
    priceYear: 799000,
    sessionsPerMonth: 5,
    popular: false,
  },
  {
    id: 'pro',
    name: 'Pro',
    priceMonth: 199000,
    priceYear: 1799000,
    sessionsPerMonth: 8,
    popular: true,
  },
];
