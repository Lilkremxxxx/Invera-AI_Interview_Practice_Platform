import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ApiError, type SessionDetail as SessionData } from '../lib/api';
import SessionDetail from '../pages/SessionDetail';
import { answer, failedAnswer, freeFeedback, pendingAnswer, session } from './review-fixtures';

const api = vi.hoisted(() => ({ get: vi.fn(), downloadPdf: vi.fn(), downloadDocx: vi.fn() }));
const auth = vi.hoisted(() => ({ user: { is_admin: false, plan_tier: 'pro', plan_status: 'active' } }));
const toast = vi.hoisted(() => vi.fn());

vi.mock('../lib/api', async (importOriginal) => ({ ...(await importOriginal<object>()), sessionsApi: api }));
vi.mock('../contexts/LanguageContext', () => ({ useLanguage: () => ({ language: 'vi', t: (_: string, key: string) => key }) }));
vi.mock('../contexts/AuthContext', () => ({ useAuthContext: () => auth }));
vi.mock('../hooks/use-toast', () => ({ useToast: () => ({ toast }) }));
vi.mock('../pages/session-detail/ProgressChart', () => ({ default: () => <div>chart</div> }));

const renderPage = (data?: SessionData) => {
  if (data) api.get.mockResolvedValue(data);
  const client = new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/app/sessions/session-1']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route path="/app/sessions/:id" element={<SessionDetail />} />
          <Route path="/app/interview/:id" element={<p>interview room</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
};

const headingLevels = () => screen.getAllByRole('heading').map((heading) => Number(heading.tagName[1]));

describe('SessionDetail', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    auth.user = { is_admin: false, plan_tier: 'pro', plan_status: 'active' };
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('shows a skeleton while loading', () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Đang tải buổi phỏng vấn');
  });

  it('says not found at once, without asking again', async () => {
    api.get.mockRejectedValue(new ApiError('missing', 404));
    renderPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy buổi phỏng vấn này' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Về danh sách session' })).toHaveAttribute('href', '/app/sessions');
    expect(screen.queryByRole('button', { name: 'Thử lại' })).not.toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('offers a retry when loading fails, and recovers', async () => {
    api.get.mockRejectedValue(new ApiError('down', 500));
    renderPage();
    const retry = await screen.findByRole('button', { name: 'Thử lại' });
    api.get.mockResolvedValue(session());
    fireEvent.click(retry);
    expect(await screen.findByRole('heading', { level: 1, name: 'Xem lại buổi phỏng vấn' })).toBeInTheDocument();
  });

  it('invites the person to continue when the session has no answers', async () => {
    renderPage(session({ status: 'IN_PROGRESS', answers: [], avg_score: null, evaluation_report: null }));
    expect(await screen.findByText('Chưa có câu trả lời nào')).toBeInTheDocument();
    expect(screen.getByText('Chưa có điểm')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(await screen.findByText('interview room')).toBeInTheDocument();
  });

  it('shows what is ready while other answers are being scored', async () => {
    renderPage(session({ evaluation_report: null, avg_score: 4, answers: [answer('a1', 1, { score: 8 }), pendingAnswer('a2', 2)] }));
    expect(await screen.findByText('Đang chấm 1 câu')).toBeInTheDocument();
    expect(screen.getByText('Tạm tính trên các câu đã chấm')).toBeInTheDocument();
    expect(screen.getByTestId('overall-score')).toHaveTextContent('8.0');
    expect(screen.getByText('AI đang phân tích câu trả lời và chấm điểm...')).toBeInTheDocument();
    expect(screen.queryByText('Đang xử lý...')).not.toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: /Câu 2/ })).toHaveTextContent('Chưa có điểm');
    expect(screen.getByText('AI đang chuẩn bị báo cáo')).toBeInTheDocument();
  });

  it('keeps the transcript of an answer that failed, without a zero score', async () => {
    renderPage(session({ avg_score: 3.5, answers: [answer('a1', 1), failedAnswer('a2', 2)] }));
    expect(await screen.findByText('Có 1 câu chưa chấm được')).toBeInTheDocument();
    const failed = screen.getByRole('listitem', { name: /Câu 2/ });
    expect(failed).toHaveTextContent('nhóm nộp đúng hạn');
    expect(failed).toHaveTextContent('Chưa chấm được câu này.');
    expect(failed).not.toHaveTextContent('0.0');
    expect(screen.getByTestId('overall-score')).toHaveTextContent('7.0');
  });

  it('says a keyword score is provisional, for an answer and for a follow-up', async () => {
    const label = 'Điểm tạm tính: lúc đó AI chấm điểm không dùng được, nên điểm này được ước lượng theo từ khóa.';
    renderPage(session({
      answers: [
        answer('a1', 1, {
          score: 6, score_source: 'fallback',
          follow_up_question_text: 'Vì sao?', follow_up_answer_text: 'Vì nhanh hơn.',
          follow_up_score: 5, follow_up_score_source: 'model', follow_up_feedback: freeFeedback,
        }),
        answer('a2', 2, {
          score_source: 'guard',
          follow_up_question_text: 'Sau đó?', follow_up_answer_text: 'Em viết lại.',
          follow_up_score: 4, follow_up_score_source: 'fallback', follow_up_feedback: freeFeedback,
        }),
      ],
    }));
    const estimated = await screen.findByRole('listitem', { name: /^Câu 1/ });
    expect(estimated).toHaveTextContent('6.0/10');
    expect(estimated).toHaveTextContent(label);
    expect(screen.getByRole('listitem', { name: 'Câu hỏi thêm. Vì sao?' })).not.toHaveTextContent('tạm tính');
    expect(screen.getByRole('listitem', { name: /^Câu 2/ })).not.toHaveTextContent('tạm tính');
    expect(screen.getByRole('listitem', { name: /Sau đó/ })).toHaveTextContent(label);
  });

  it('does not say that a session where every answer failed is still waiting', async () => {
    const failed = answer('a1', 1, { score: 0, score_source: 'error', feedback: 'Lỗi chấm điểm.' });
    renderPage(session({ avg_score: null, evaluation_report: null, answers: [failed] }));
    expect(await screen.findByText('Hoàn thành')).toBeInTheDocument();
    expect(screen.queryByText('Đợi AI chấm điểm')).not.toBeInTheDocument();
    expect(screen.getByTestId('overall-score')).toHaveTextContent('Không có điểm');
    expect(screen.getByRole('listitem', { name: /Câu 1/ })).toHaveTextContent('Không có điểm');
    expect(screen.queryByText('Chưa có điểm')).not.toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('0.0');
  });

  it('shows scores, criteria, speaking indicators and the report when all is ready', async () => {
    renderPage(session({
      practice_plan: 'plan',
      answers: [
        answer('a1', 1, {
          telemetry_data: { speakingPace: 120, longPausesCount: 2, fillerWordsCount: 3, gazeRatio: 0.8 },
          follow_up_question_text: 'Nhóm ưu tiên việc nào?',
        }),
        answer('a2', 2),
      ],
    }));
    const criteria = await screen.findByRole('region', { name: 'Đánh giá theo tiêu chí' });
    expect(within(criteria).getByRole('heading', { level: 3, name: 'Hiểu vấn đề và bối cảnh' })).toBeInTheDocument();
    expect(within(criteria).getAllByText('Yếu').length).toBeGreaterThan(0);
    expect(screen.getByRole('region', { name: 'Cách bạn nói' })).toHaveTextContent(/120\s*từ\/phút, vừa phải/);
    const suggested = screen.getByRole('listitem', { name: 'Câu hỏi gợi ý. Nhóm ưu tiên việc nào?' });
    expect(suggested).toHaveTextContent('Bạn có thể luyện trả lời câu này ở buổi sau.');
    expect(screen.getByText('128 WPM')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Xem kế hoạch học tập' })).toHaveAttribute('href', '/app/plan?session_id=session-1');
    expect(screen.getByRole('link', { name: 'Tạo session mới' })).toHaveAttribute('href', '/app/new');

    const levels = headingLevels();
    expect(levels[0]).toBe(1);
    levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1]).toBeLessThanOrEqual(1));
  });

  it('jumps from a criterion quote to the same words in the transcript, each time it is used', async () => {
    renderPage(session({ answers: [answer('a1', 1)] }));
    const quote = await screen.findByRole('button', { name: /nhóm em bị trễ ba ngày/ });
    fireEvent.click(quote);

    const mark = within(screen.getByRole('list', { name: 'Các câu trả lời' })).getByText('nhóm em bị trễ ba ngày');
    expect(mark.tagName).toBe('MARK');
    expect(mark).toHaveFocus();
    expect(mark.scrollIntoView).toHaveBeenCalledWith({ block: 'center', behavior: 'smooth' });

    quote.focus();
    fireEvent.click(quote);
    expect(mark).toHaveFocus();
  });

  it('shows a quote it cannot find as plain text', async () => {
    renderPage(session({ answers: [answer('a1', 1, { answer_text: 'Em nói chuyện khác.' })] }));
    expect(await screen.findByText(/nhóm em bị trễ ba ngày/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /nhóm em bị trễ ba ngày/ })).not.toBeInTheDocument();
  });

  it('gives free accounts levels and the upgrade line, but no quotes and no export', async () => {
    auth.user = { is_admin: false, plan_tier: 'free_trial', plan_status: 'active' };
    renderPage(session({ answers: [answer('a1', 1, { feedback: freeFeedback })] }));
    const criteria = await screen.findByRole('region', { name: 'Đánh giá theo tiêu chí' });
    expect(within(criteria).getByText('Tốt')).toBeInTheDocument();
    expect(within(criteria).getByText(/^Nâng cấp lên gói Basic/)).toBeInTheDocument();
    expect(within(criteria).queryByRole('blockquote')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Xuất PDF' })).not.toBeInTheDocument();
  });

  it('exports to PDF and DOCX, and reports a failure', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.download);
    });
    api.downloadPdf.mockResolvedValue({ blob: new Blob(), filename: null });
    api.downloadDocx.mockRejectedValue(new Error('nope'));
    renderPage(session());

    fireEvent.click(await screen.findByRole('button', { name: 'Xuất PDF' }));
    await waitFor(() => expect(clicked).toEqual(['invera-session-session-.pdf']));
    fireEvent.click(await screen.findByRole('button', { name: 'Xuất DOCX' }));
    await waitFor(() => expect(toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Không thể xuất file lúc này.' })));
  });
});
