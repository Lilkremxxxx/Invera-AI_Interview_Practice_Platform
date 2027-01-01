import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getLandingCopy } from '../components/landing/copy';
import { LanguageProvider } from '../contexts/LanguageContext';
import Index from '../pages/Index';

const auth = vi.hoisted(() => ({ isAuthenticated: false }));
vi.mock('../contexts/AuthContext', () => ({ useAuthContext: () => auth }));

const renderLanding = (language: 'vi' | 'en' = 'vi') => {
  localStorage.setItem('invera-language', language);
  return render(
    <MemoryRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <LanguageProvider><Index /></LanguageProvider>
    </MemoryRouter>,
  );
};

const hrefs = (name: string) => screen.getAllByRole('link', { name }).map((link) => link.getAttribute('href'));

describe('landing page', () => {
  beforeEach(() => {
    localStorage.clear();
    auth.isAuthenticated = false;
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
  });

  it('sends guests to sign up, from the navbar, the hero and the end of the page', () => {
    renderLanding();
    expect(hrefs('Đăng ký và luyện thử')).toEqual(['/signup', '/signup', '/signup']);
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login');
  });

  it('sends signed-in people to a new session and hides the login links', () => {
    auth.isAuthenticated = true;
    renderLanding();
    expect(hrefs('Bắt đầu buổi luyện mới')).toEqual(['/app/new', '/app/new', '/app/new']);
    expect(screen.queryByRole('link', { name: 'Đăng nhập' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Bảng điều khiển' })).toHaveAttribute('href', '/app');
  });

  it.each(['vi', 'en'] as const)('makes no claim the repository cannot back (%s)', (language) => {
    const { container } = renderLanding(language);
    expect(container.textContent).not.toMatch(
      /10[.,]000|500\+|4[.,]9|95%|Google|Amazon|Meta\b|mentor|hàng nghìn|thousands|mã hóa|encrypted|trên máy bạn|on your device/i,
    );
    expect(container.querySelector('video')).toBeNull();
    expect(screen.getAllByText(language === 'vi' ? /^Buổi mẫu/ : /^Sample session/).length).toBeGreaterThan(0);
  });

  it('keeps the anchors other pages link to, and headings in order', () => {
    const { container } = renderLanding();
    for (const id of ['features', 'pricing', 'faq']) expect(container.querySelector(`#${id}`)).not.toBeNull();
    const levels = screen.getAllByRole('heading').map((heading) => Number(heading.tagName[1]));
    expect(levels[0]).toBe(1);
    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    levels.forEach((level, index) => index > 0 && expect(level - levels[index - 1]).toBeLessThanOrEqual(1));
  });

  it.each(['vi', 'en'] as const)('marks the words each criterion rests on (%s)', (language) => {
    renderLanding(language);
    const features = document.getElementById('features')!;
    const { criteria } = getLandingCopy(language);
    for (const { name, quote, comment } of criteria) {
      const button = within(features).getByRole('button', { name: new RegExp(`^${name}`) });
      fireEvent.click(button);
      expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(features.querySelector('mark')?.textContent ?? null).toBe(quote);
      expect(within(features).getByRole('status')).toHaveTextContent(comment);
    }
  });
});
