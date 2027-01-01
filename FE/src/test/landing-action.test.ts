import { describe, expect, it } from 'vitest';

import { primaryAction } from '../components/landing/primary-action';

describe('primaryAction', () => {
  it('sends guests to sign up and signed-in people to a new session', () => {
    expect(primaryAction(false, 'vi')).toEqual({ to: '/signup', label: 'Đăng ký và luyện thử' });
    expect(primaryAction(true, 'vi')).toEqual({ to: '/app/new', label: 'Bắt đầu buổi luyện mới' });
    expect(primaryAction(false, 'en')).toEqual({ to: '/signup', label: 'Sign up and try it' });
    expect(primaryAction(true, 'en')).toEqual({ to: '/app/new', label: 'Start a new session' });
  });
});
