import { CompanyPageShell } from '@/components/layout/CompanyPageShell';
import { useLanguage } from '@/contexts/LanguageContext';

const Terms = () => {
  const { language } = useLanguage();
  const vi = language === 'vi';

  const copy = {
    eyebrow: vi ? 'Điều khoản' : 'Terms',
    title: vi ? 'Điều khoản sử dụng Invera' : 'Terms of use for Invera',
    description: vi
      ? 'Khi tạo tài khoản, bạn đồng ý với các điều dưới đây. Cập nhật ngày 01/01/2027.'
      : 'By creating an account you agree to the points below. Updated on 1 January 2027.',
    sections: vi
      ? [
          {
            heading: 'Tài khoản',
            body: 'Hãy dùng email của chính bạn, giữ kín mật khẩu và mã xác thực. Bạn chịu trách nhiệm về những gì diễn ra trong tài khoản của mình.',
          },
          {
            heading: 'Nội dung bạn tải lên',
            body: 'CV, ảnh và câu trả lời vẫn là của bạn. Trang Quyền riêng tư nói rõ Invera dùng chúng vào việc gì. Đừng đưa vào thông tin mật của công ty hoặc dữ liệu cá nhân của người khác khi bạn không được phép.',
          },
          {
            heading: 'Việc không được làm',
            body: 'Không gửi thư rác, không tấn công hay làm quá tải hệ thống, không tìm cách xem dữ liệu của người khác và không tải lên nội dung trái pháp luật. Invera có thể xoá tài khoản vi phạm.',
          },
          {
            heading: 'Điểm do AI chấm',
            body: 'Điểm và nhận xét do AI tạo ra và có thể sai. Chúng dùng để luyện tập và không bảo đảm kết quả tuyển dụng.',
          },
          {
            heading: 'Gói và thanh toán',
            body: 'Tài khoản mới có một buổi dùng thử. Gói tháng kéo dài 30 ngày, gói năm kéo dài 365 ngày, và số buổi được tính lại mỗi 30 ngày. Thanh toán qua PayOS bằng tiền thật. Invera không tự động gia hạn hay trừ tiền. Khi gói hết hạn, các tính năng trả phí dừng lại nhưng dữ liệu của bạn vẫn còn. Nếu đã trả tiền mà gói chưa được kích hoạt, hoặc bạn muốn hỏi về hoàn tiền, hãy xem trang Liên hệ.',
          },
          {
            heading: 'Tình trạng dịch vụ',
            body: 'Dịch vụ có thể gián đoạn khi bảo trì hoặc khi bên cung cấp AI gặp sự cố. Điều khoản có thể thay đổi, và ngày cập nhật được ghi ở đầu trang.',
          },
        ]
      : [
          {
            heading: 'Your account',
            body: 'Use your own email and keep your password and verification codes private. You are responsible for what happens in your account.',
          },
          {
            heading: 'What you upload',
            body: 'Your resume, pictures and answers stay yours. The Privacy page says what Invera uses them for. Do not include confidential company information, or personal data of others without permission.',
          },
          {
            heading: 'What is not allowed',
            body: 'Do not send spam, attack or overload the system, try to see the data of others, or upload illegal content. Invera may delete accounts that do.',
          },
          {
            heading: 'AI scores',
            body: 'Scores and comments are written by AI and can be wrong. They are for practice and do not guarantee a hiring result.',
          },
          {
            heading: 'Plans and payment',
            body: 'A new account has one trial session. A monthly plan lasts 30 days, a yearly plan lasts 365 days, and the number of sessions renews every 30 days. Payments go through PayOS and use real money. Invera never renews or charges automatically. When a plan ends, the paid features stop and your data stays. If you paid and the plan is not active, or you have a question about a refund, see the Contact page.',
          },
          {
            heading: 'Availability',
            body: 'The service can be interrupted by maintenance or by a problem at an AI provider. These terms can change, and the date of the last update is at the top of the page.',
          },
        ],
  };

  return (
    <CompanyPageShell eyebrow={copy.eyebrow} title={copy.title} description={copy.description}>
      <div className="grid gap-5">
        {copy.sections.map((section) => (
          <div key={section.heading} className="rounded-[28px] bg-white p-8 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-2xl font-semibold text-slate-950">{section.heading}</h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600">{section.body}</p>
          </div>
        ))}
      </div>
    </CompanyPageShell>
  );
};

export default Terms;
