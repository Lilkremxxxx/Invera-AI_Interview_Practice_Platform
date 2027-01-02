import { CompanyPageShell } from '@/components/layout/CompanyPageShell';
import { useLanguage } from '@/contexts/LanguageContext';

const ISSUES_URL = 'https://github.com/Lilkremxxxx/Invera-AI_Interview_Practice_Platform/issues';

const Contact = () => {
  const { language } = useLanguage();
  const vi = language === 'vi';

  const cards = [
    {
      title: vi ? 'Tài khoản, thanh toán, dữ liệu cá nhân' : 'Account, payments, personal data',
      body: vi
        ? 'Trả lời một email bất kỳ mà Invera đã gửi cho bạn, ví dụ email chứa mã xác thực, email đặt lại mật khẩu hoặc email xác nhận thanh toán. Nếu hỏi về thanh toán, hãy ghi mã đơn có trong trang Nâng cấp gói. Đừng gửi mật khẩu hay mã xác thực.'
        : 'Reply to any email Invera has sent you, such as the verification code, the password reset or the payment confirmation. For a payment, include the order code from the Upgrade plan page. Never send your password or a verification code.',
    },
    {
      title: vi ? 'Lỗi và góp ý' : 'Bugs and suggestions',
      body: vi
        ? 'Tạo một mục trên trang GitHub của dự án. Trang này công khai, vì vậy đừng ghi thông tin cá nhân hay nội dung câu trả lời của bạn.'
        : 'Open an issue on the project GitHub page. The page is public, so leave out personal details and the content of your answers.',
      link: { href: ISSUES_URL, label: vi ? 'Mở trang GitHub' : 'Open GitHub' },
    },
    {
      title: vi ? 'Xoá tài khoản' : 'Delete your account',
      body: vi
        ? 'Bạn tự làm được: đăng nhập, mở Cài đặt rồi chọn xoá tài khoản.'
        : 'You can do this yourself: sign in, open Settings and choose to delete your account.',
    },
  ];

  return (
    <CompanyPageShell
      eyebrow={vi ? 'Liên hệ' : 'Contact'}
      title={vi ? 'Liên hệ với Invera' : 'Contact Invera'}
      description={vi ? 'Chọn cách phù hợp với việc bạn cần.' : 'Choose the way that fits what you need.'}
    >
      <div className="grid gap-5 md:grid-cols-3">
        {cards.map((item) => (
          <div key={item.title} className="rounded-[28px] bg-white p-8 shadow-sm ring-1 ring-slate-200">
            <h2 className="text-lg font-semibold text-slate-950">{item.title}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600">{item.body}</p>
            {item.link && (
              <a
                href={item.link.href}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex min-h-11 items-center font-semibold text-teal-800 dark:text-accent underline underline-offset-4"
              >
                {item.link.label}
              </a>
            )}
          </div>
        ))}
      </div>
    </CompanyPageShell>
  );
};

export default Contact;
