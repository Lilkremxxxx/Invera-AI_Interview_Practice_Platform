import { CompanyPageShell } from '@/components/layout/CompanyPageShell';
import { useLanguage } from '@/contexts/LanguageContext';

// Every sentence here describes what the code and the server do. Change both together.
const Privacy = () => {
  const { language } = useLanguage();
  const vi = language === 'vi';

  const copy = {
    eyebrow: vi ? 'Quyền riêng tư' : 'Privacy',
    title: vi ? 'Invera xử lý dữ liệu của bạn thế nào' : 'How Invera handles your data',
    description: vi
      ? 'Trang này nói rõ dữ liệu nào được lưu, dữ liệu nào được gửi ra ngoài và cách bạn xoá chúng. Cập nhật ngày 01/01/2027.'
      : 'This page says what is stored, what is sent to others and how you can delete it. Updated on 1 January 2027.',
    sections: vi
      ? [
          {
            heading: 'Dữ liệu được lưu',
            body: 'Email, tên và mật khẩu đã băm. Ảnh đại diện và CV nếu bạn tải lên. Các buổi luyện: câu hỏi, phần chữ của câu trả lời, điểm, nhận xét và số liệu từ camera. Gói đang dùng và lịch sử đơn thanh toán. Nếu bạn đăng nhập bằng Google, Invera nhận email và thông tin hồ sơ cơ bản từ Google.',
          },
          {
            heading: 'Giọng nói và camera',
            body: 'Hình từ camera được phân tích ngay trong trình duyệt và không được gửi đi. Chỉ các con số rút ra từ đó, như tỉ lệ nhìn vào camera, được gửi về. Giọng nói được chuyển thành chữ ngay trên máy của bạn, và chỉ phần chữ được gửi đi. Nếu máy không chạy được bộ nhận dạng hoặc không nghe ra, bản ghi âm được gửi tới máy chủ Invera để chuyển thành chữ, rồi bị xoá khi xử lý xong. Phần chữ được giữ lại trong tài khoản của bạn.',
          },
          {
            heading: 'Dữ liệu gửi cho bên khác',
            body: 'DeepSeek nhận câu hỏi, phần chữ của câu trả lời, số liệu từ camera và nội dung CV nếu có, để chấm điểm và tạo câu hỏi. DeepSeek cũng nhận nội dung bạn hỏi trong phần QnA. Google nhận câu hỏi, vị trí và cấp độ để đọc thành tiếng trong phỏng vấn trực tiếp, và không nhận giọng nói của bạn. PayOS nhận tên, email và thông tin đơn khi bạn thanh toán. Cloudflare chuyển tiếp mọi kết nối tới trang này. Các bên này có thể xử lý dữ liệu ngoài Việt Nam.',
          },
          {
            heading: 'Cookie và bộ nhớ trình duyệt',
            body: 'Invera dùng cookie để giữ đăng nhập, và dùng bộ nhớ trình duyệt để nhớ ngôn ngữ, giao diện và vài lựa chọn của bạn. Cloudflare Web Analytics đo lượt xem và tốc độ tải trang. Invera không dùng cookie quảng cáo.',
          },
          {
            heading: 'Xoá dữ liệu',
            body: 'Bạn có thể xoá ảnh đại diện và CV trong Hồ sơ. Khi bạn xoá tài khoản trong Cài đặt, các buổi luyện, câu trả lời, điểm, CV và lịch sử đơn đều bị xoá khỏi hệ thống. Bản sao lưu cơ sở dữ liệu hằng ngày còn giữ dữ liệu cũ khoảng 14 ngày rồi tự xoá. Dữ liệu đã gửi cho các bên ở trên theo chính sách của họ.',
          },
          {
            heading: 'Ai xem được',
            body: 'Người dùng khác không xem được buổi luyện của bạn. Người vận hành Invera có quyền truy cập máy chủ và cơ sở dữ liệu để bảo trì và hỗ trợ.',
          },
        ]
      : [
          {
            heading: 'What is stored',
            body: 'Your email, name and hashed password. Your avatar and resume if you upload them. Your sessions: the questions, the text of your answers, scores, comments and numbers from the camera. Your plan and your payment orders. If you sign in with Google, Invera receives your email and basic profile from Google.',
          },
          {
            heading: 'Voice and camera',
            body: 'The camera picture is analysed in your browser and is not sent. Only numbers taken from it are sent, such as how often you looked at the camera. Your speech is turned into text on your own device, and only the text is sent. If your device cannot run the recognition or make out the words, the recording is sent to the Invera server to be turned into text and is deleted once it has been processed. The text stays in your account.',
          },
          {
            heading: 'What is sent to others',
            body: 'DeepSeek receives the question, the text of your answer, the camera numbers and the text of your resume if there is one, to score answers and write questions. It also receives what you ask in QnA. Google receives the question, role and level to read the question aloud in live interviews, and does not receive your voice. PayOS receives your name, email and the order details when you pay. Cloudflare carries every connection to this site. These companies may process data outside Vietnam.',
          },
          {
            heading: 'Cookies and browser storage',
            body: 'Invera uses a cookie to keep you signed in, and browser storage to remember your language, theme and a few choices. Cloudflare Web Analytics measures page views and loading speed. Invera uses no advertising cookies.',
          },
          {
            heading: 'Deleting your data',
            body: 'You can delete your avatar and resume in Profile. When you delete your account in Settings, your sessions, answers, scores, resume and payment orders are removed from the system. Daily database backups keep older data for about 14 days and are then deleted. Data already sent to the companies above follows their own policies.',
          },
          {
            heading: 'Who can see it',
            body: 'Other users cannot see your sessions. The people who run Invera can access the server and the database for maintenance and support.',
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

export default Privacy;
