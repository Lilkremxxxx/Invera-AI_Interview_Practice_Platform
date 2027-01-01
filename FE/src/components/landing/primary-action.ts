/** One rule for every main button on the landing page and in its navbar. */
export function primaryAction(isAuthenticated: boolean, language: 'vi' | 'en') {
  if (isAuthenticated) {
    return { to: '/app/new', label: language === 'vi' ? 'Bắt đầu buổi luyện mới' : 'Start a new session' };
  }
  return { to: '/signup', label: language === 'vi' ? 'Đăng ký và luyện thử' : 'Sign up and try it' };
}
