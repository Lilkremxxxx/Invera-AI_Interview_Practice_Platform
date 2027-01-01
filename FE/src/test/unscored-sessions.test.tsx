import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import Plan from '../pages/Plan';
import AdminSessions from '../pages/admin/AdminSessions';
import { session } from './review-fixtures';

const sessionsApi = vi.hoisted(() => ({ list: vi.fn(), get: vi.fn() }));
const adminApi = vi.hoisted(() => ({ getStats: vi.fn(), getSessions: vi.fn() }));
const ui = vi.hoisted(() => ({ language: 'en' }));

vi.mock('../lib/api', async (importOriginal) => ({ ...(await importOriginal<object>()), sessionsApi, adminApi }));
vi.mock('../contexts/LanguageContext', () => ({ useLanguage: () => ({ language: ui.language, t: (_: string, key: string) => key }) }));
vi.mock('../contexts/AuthContext', () => ({ useAuthContext: () => ({ user: { is_admin: false, plan_tier: 'pro', plan_status: 'active' } }) }));
vi.mock('../hooks/use-toast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const show = (page: JSX.Element) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>{page}</MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  ui.language = 'en';
});

describe('Plan', () => {
  const open = (avg_score: number | null) => {
    sessionsApi.list.mockResolvedValue([session({ avg_score })]);
    sessionsApi.get.mockResolvedValue(session({ avg_score }));
    show(<Plan />);
  };

  it.each([['en', 'Session Average Score', 'Not scored'], ['vi', 'Điểm trung bình phiên', 'Không có điểm']])(
    'says in %s that the session was not scored', async (language, label, text) => {
      ui.language = language;
      open(null);
      expect((await screen.findByText(label)).parentElement).toHaveTextContent(text);
    },
  );

  it.each(['en', 'vi'])('promises no percentage of improvement in %s', async (language) => {
    ui.language = language;
    open(7);
    expect(await screen.findByText(/Interview Prep Tip|Gợi ý luyện tập/)).toBeInTheDocument();
    expect(document.body).not.toHaveTextContent('80%');
  });

  it('keeps a real zero', async () => {
    open(0);
    expect((await screen.findByText('Session Average Score')).parentElement).toHaveTextContent('0.0');
  });
});

describe('AdminSessions', () => {
  const row = (id: string, status: string, avg_score: number | null) => ({
    id, user_id: id, user_email: `${id}@example.com`, user_full_name: null, major: 'technology', role: 'frontend', level: 'junior',
    mode: 'camera', status, created_at: '2026-06-10T00:00:00Z', completed_at: null, question_count: 1, avg_score, time_limit_minutes: null,
  });

  it('lists a completed session without an average as not scored, and has no average of its own', async () => {
    adminApi.getStats.mockResolvedValue({ total_sessions: 3, completed_sessions: 2, avg_score: null });
    adminApi.getSessions.mockResolvedValue({ items: [row('failed', 'COMPLETED', null), row('zero', 'COMPLETED', 0), row('open', 'IN_PROGRESS', null)], total: 3 });
    show(<AdminSessions />);

    const cells = async (id: string) => within((await screen.findByText(`${id}@example.com`)).closest('tr')!).getAllByRole('cell')[3].textContent;
    expect(await cells('failed')).toBe('Not scored');
    expect(await cells('zero')).toBe('0 / 10');
    expect(await cells('open')).toBe('-');
    expect(screen.getByText('Average Score').parentElement!.parentElement).toHaveTextContent(/^Average Score—$/);
  });
});
