import { Link, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Plus,
  History, 
  ClipboardList,
  MessageSquareText,
  User, 
  Settings, 
  LogOut,
  CreditCard,
  ChevronLeft,
  ChevronRight,
  Menu,
  ShieldCheck,
  Radio
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';
import { useLanguage } from '@/contexts/LanguageContext';
import { BrandIcon } from '@/components/layout/BrandIcon';
import { useAuthContext } from '@/contexts/AuthContext';
import { formatPlanLabel, userInitials } from '@/lib/plans';

export const AppSidebar = () => {
  const location = useLocation();
  const isMobile = useIsMobile();
  const [menuOpen, setMenuOpen] = useState(false);
  const [railCollapsed, setCollapsed] = useState(false);
  const collapsed = railCollapsed && !isMobile;
  const { t, language } = useLanguage();
  const { user, logout } = useAuthContext();

  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth < 1024) {
        setCollapsed(true);
      }
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => setMenuOpen(false), [location.key]);

  // Practise, look back, account. The groups are told apart by space.
  const menuGroups = [
    [
      { icon: LayoutDashboard, label: t('sidebar', 'dashboard'), path: '/app' },
      { icon: Radio, label: 'Live session', path: '/app/live' },
    ],
    [
      { icon: History, label: t('sidebar', 'sessions'), path: '/app/sessions' },
      { icon: ClipboardList, label: language === 'vi' ? 'Lộ trình' : 'Plan', path: '/app/plan' },
      { icon: MessageSquareText, label: t('sidebar', 'qna'), path: '/app/qna' },
    ],
    [
      user?.is_admin
        ? { icon: ShieldCheck, label: language === 'vi' ? 'Quay lại Admin' : 'Back to Admin', path: '/admin' }
        : { icon: CreditCard, label: language === 'vi' ? 'Nâng cấp gói' : 'Upgrade plan', path: '/app/upgrade' },
      { icon: User, label: t('sidebar', 'profile'), path: '/app/profile' },
      { icon: Settings, label: t('sidebar', 'settings'), path: '/app/settings' },
    ],
  ];

  const isCurrent = (path: string) => location.pathname === path || (path !== '/app' && location.pathname.startsWith(path));
  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar';

  const content = (
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="p-4 flex items-center justify-between">
          <Link to="/app" className="flex items-center gap-2.5">
            <BrandIcon className="w-9 h-9" />
            {!collapsed && (
              <span className="font-bold text-lg tracking-tight">invera</span>
            )}
          </Link>
          {!isMobile && <button
            onClick={() => setCollapsed(!collapsed)}
            aria-label={t('sidebar', collapsed ? 'expand' : 'collapse')}
            className="p-1 rounded hover:bg-sidebar-accent transition-colors"
          >
            {collapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <ChevronLeft className="w-4 h-4" />
            )}
          </button>}
        </div>

        <nav className="flex-1 overflow-y-auto p-3">
          <Link
            to="/app/new"
            aria-current={isCurrent('/app/new') ? 'page' : undefined}
            className={cn('flex min-h-11 items-center gap-3 rounded-lg bg-sidebar-primary px-3 font-semibold text-sidebar-primary-foreground transition-colors hover:bg-sidebar-primary/90', focusRing)}
          >
            <Plus className="h-5 w-5 shrink-0" aria-hidden />
            <span className={collapsed ? 'sr-only' : undefined}>{t('sidebar', 'newSession')}</span>
          </Link>
          {menuGroups.map((group) => (
            <ul key={group[0].path} className="mt-5 space-y-0.5">
              {group.map(({ icon: Icon, label, path }) => (
                <li key={path}>
                  <Link
                    to={path}
                    aria-current={isCurrent(path) ? 'page' : undefined}
                    className={cn(
                      'flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium transition-colors',
                      isCurrent(path)
                        ? 'bg-sidebar-accent text-sidebar-foreground [&>svg]:text-sidebar-primary'
                        : 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground',
                      focusRing,
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    <span className={collapsed ? 'sr-only' : undefined}>{label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ))}
        </nav>

        {/* User Section */}
        <div className="p-3 border-t border-sidebar-border">
          {!collapsed && (
            <div className="flex items-center gap-3 px-3 py-2 mb-2">
              <Avatar className="h-8 w-8 border border-sidebar-border/70">
                <AvatarImage src={user?.avatar_url ?? undefined} alt={user?.email ?? 'User avatar'} />
                <AvatarFallback className="bg-sidebar-accent text-sidebar-foreground text-sm font-medium">
                  {userInitials(user)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.full_name || user?.email?.split('@')[0] || t('sidebar', 'user')}</p>
                <p className="text-xs text-sidebar-foreground/75 truncate">{formatPlanLabel(user, language)}</p>
              </div>
            </div>
          )}
          <Button 
            variant="ghost" 
            size={collapsed ? "icon" : "default"}
            className={cn(
              "w-full text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent",
              collapsed ? "justify-center" : "justify-start"
            )}
            onClick={logout}
          >
            <>
              <LogOut className="w-4 h-4" />
              <span className={collapsed ? "sr-only" : "ml-2"}>{t('sidebar', 'logout')}</span>
            </>
          </Button>
        </div>
      </div>
  );

  if (isMobile) {
    return (
      <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-sidebar-border bg-sidebar px-3 text-sidebar-foreground">
        <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label={t('sidebar', 'openMenu')}>
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent
            side="left"
            aria-describedby={undefined}
            className="w-64 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
            // By default Radix skips links, which puts the focus on the sign-out button.
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              (event.currentTarget as HTMLElement).querySelector('a')?.focus();
            }}
          >
            <SheetTitle className="sr-only">{t('sidebar', 'menu')}</SheetTitle>
            {content}
          </SheetContent>
        </Sheet>
        <BrandIcon className="h-8 w-8" />
      </header>
    );
  }

  return (
    // hidden below md: useIsMobile only knows the width after the first paint.
    <aside className={cn(
      "hidden md:block fixed left-0 top-0 h-full bg-sidebar text-sidebar-foreground border-r border-sidebar-border z-40 transition-all duration-300",
      collapsed ? "w-16" : "w-64"
    )}>
      {content}
    </aside>
  );
};
