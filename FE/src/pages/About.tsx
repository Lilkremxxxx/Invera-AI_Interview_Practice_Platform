import { CompanyPageShell } from '@/components/layout/CompanyPageShell';
import { useLanguage } from '@/contexts/LanguageContext';

const About = () => {
  const { language } = useLanguage();
  const vi = language === 'vi';

  const copy = {
    eyebrow: vi ? 'Giới thiệu' : 'About',
    title: vi ? 'Tập phỏng vấn bằng giọng nói, xem lại bằng chữ' : 'Practise interviews out loud, review them in writing',
    description: vi
      ? 'Invera dành cho sinh viên năm cuối và người mới đi làm tại Việt Nam. Dự án bắt đầu từ một đồ án nhóm ở đại học.'
      : 'Invera is for final-year students and people early in their career in Vietnam. It began as a university team project.',
    principlesTitle: vi ? 'Cách Invera làm việc' : 'How Invera works',
    principles: [
      {
        title: vi ? 'Câu hỏi theo vị trí' : 'Questions for the role',
        body: vi
          ? 'Bạn chọn ngành, vị trí và cấp độ. Nếu bạn tải CV lên, một vài câu hỏi sẽ dựa vào CV đó.'
          : 'You choose the field, the role and the level. If you upload a resume, a few questions are based on it.',
      },
      {
        title: vi ? 'Điểm có căn cứ' : 'Scores you can check',
        body: vi
          ? 'AI chấm theo sáu tiêu chí. Từ gói Basic, nhận xét có thể kèm câu bạn đã nói, và hệ thống kiểm tra rằng câu đó có thật trong câu trả lời.'
          : 'AI rates six criteria. From the Basic plan, a comment can come with the sentence you said, and the system checks that the sentence really is in your answer.',
      },
      {
        title: vi ? 'Điểm để luyện, không để tuyển' : 'For practice, not for hiring',
        body: vi
          ? 'AI có thể chấm sai. Hãy dùng điểm để biết nên tập gì tiếp. Điểm không dự đoán kết quả tuyển dụng.'
          : 'AI can get a score wrong. Use it to decide what to practise next. It does not predict a hiring decision.',
      },
    ],
    todayTitle: vi ? 'Hiện đã có' : 'Available today',
    todayItems: vi
      ? [
          'Luyện phỏng vấn bằng tiếng Việt hoặc tiếng Anh, có camera và micro',
          'Chuyển giọng nói thành chữ trên máy chủ của Invera',
          'Điểm, nhận xét và tiến độ qua các buổi luyện',
          'Phỏng vấn trực tiếp với giọng nói AI và xuất PDF, DOCX ở gói Pro và Premium',
        ]
      : [
          'Interview practice in Vietnamese or English, with a camera and a microphone',
          'Speech turned into text on the Invera server',
          'Scores, comments and progress across your sessions',
          'Live interviews with an AI voice, and PDF and DOCX export, on Pro and Premium',
        ],
  };

  return (
    <CompanyPageShell eyebrow={copy.eyebrow} title={copy.title} description={copy.description}>
      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-[28px] bg-white p-8 shadow-sm ring-1 ring-slate-200">
          <h2 className="text-2xl font-semibold text-slate-950">{copy.principlesTitle}</h2>
          <div className="mt-6 grid gap-4">
            {copy.principles.map((item) => (
              <div key={item.title} className="rounded-3xl bg-slate-50 p-5 ring-1 ring-slate-200">
                <div className="text-lg font-semibold text-slate-950">{item.title}</div>
                <p className="mt-2 text-sm leading-7 text-slate-600">{item.body}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-[28px] bg-slate-950 p-8 text-white shadow-sm">
          <h2 className="text-2xl font-semibold">{copy.todayTitle}</h2>
          <div className="mt-6 space-y-4">
            {copy.todayItems.map((item) => (
              <div key={item} className="rounded-3xl border border-white/10 bg-white/5 px-5 py-4 text-sm leading-7 text-white/85">
                {item}
              </div>
            ))}
          </div>
        </div>
      </div>
    </CompanyPageShell>
  );
};

export default About;
