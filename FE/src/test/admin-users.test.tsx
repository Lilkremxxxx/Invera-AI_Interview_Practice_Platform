import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import AdminUsers from '../pages/admin/AdminUsers';

vi.mock('../hooks/use-toast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('../contexts/LanguageContext', () => ({
  useLanguage: () => ({ language: 'en' }),
}));

const getUsers = vi.fn();
const updateUserPlan = vi.fn();
const deleteUser = vi.fn();
const downloadUserResume = vi.fn();
const adjustUserAdditionalSessions = vi.fn();
const exportActiveUsers = vi.fn();

vi.mock('../lib/api', () => ({
  adminApi: {
    getUsers: (...args: unknown[]) => getUsers(...args),
    updateUserPlan: (...args: unknown[]) => updateUserPlan(...args),
    deleteUser: (...args: unknown[]) => deleteUser(...args),
    downloadUserResume: (...args: unknown[]) => downloadUserResume(...args),
    adjustUserAdditionalSessions: (...args: unknown[]) => adjustUserAdditionalSessions(...args),
    exportActiveUsers: (...args: unknown[]) => exportActiveUsers(...args),
  },
}));

describe('AdminUsers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    Object.defineProperty(URL, 'createObjectURL', {
      writable: true,
      value: vi.fn(() => 'blob:excel'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      writable: true,
      value: vi.fn(),
    });

    getUsers.mockResolvedValue([
      {
        id: 'user-1',
        email: 'candidate@example.com',
        created_at: '2026-05-05T00:00:00Z',
        full_name: 'Candidate',
        is_admin: false,
        is_primary_admin: false,
        provider: 'local',
        email_verified: true,
        plan_tier: 'pro',
        plan_status: 'active',
        plan_billing_period: 'month',
        plan_started_at: '2026-05-05T00:00:00Z',
        plan_expires_at: '2026-06-05T00:00:00Z',
        sessions_used: 3,
        session_limit: 8,
        additional_sessions: 2,
        additional_sessions_purchased: 6,
        can_start_new_session: true,
        can_use_qna: true,
        avg_score: 8.4,
        resume_uploaded: false,
      },
    ]);
    updateUserPlan.mockResolvedValue({});
    deleteUser.mockResolvedValue({});
    downloadUserResume.mockResolvedValue({ blob: new Blob(['resume']), filename: 'resume.pdf' });
    adjustUserAdditionalSessions.mockResolvedValue({});
    exportActiveUsers.mockResolvedValue({ blob: new Blob(['excel']), filename: 'active-users.xlsx' });
  });

  it('shows purchased and remaining session totals', async () => {
    render(<AdminUsers />);

    await waitFor(() => {
      expect(screen.getByText('candidate@example.com')).toBeTruthy();
    });

    expect(screen.getByText(/Purchased sessions/i)).toBeTruthy();
    expect(screen.getByText(/Remaining sessions/i)).toBeTruthy();
    expect(screen.getByText('6')).toBeTruthy();
  });

  it('submits a manual additional-session adjustment', async () => {
    render(<AdminUsers />);

    await waitFor(() => {
      expect(screen.getByText('candidate@example.com')).toBeTruthy();
    });

    const input = screen.getByRole('spinbutton');
    fireEvent.change(input, { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: /apply sessions/i }));

    await waitFor(() => {
      expect(adjustUserAdditionalSessions).toHaveBeenCalledWith('user-1', { delta: 3 });
    });
  });

  it('exports the active-user workbook', async () => {
    render(<AdminUsers />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /export active users excel/i })).toBeTruthy();
    });

    fireEvent.click(screen.getByRole('button', { name: /export active users excel/i }));

    await waitFor(() => {
      expect(exportActiveUsers).toHaveBeenCalledTimes(1);
      expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:excel');
    });
  });
});
