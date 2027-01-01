import { Link, useLocation } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Menu, X, Globe } from 'lucide-react';
import { useState } from 'react';
import { primaryAction } from '@/components/landing/primary-action';
import { useAuthContext } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { BrandIcon } from '@/components/layout/BrandIcon';

export const Navbar = () => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const isLanding = location.pathname === '/';
  const { t, language, setLanguage } = useLanguage();
  const { isAuthenticated } = useAuthContext();
  const action = primaryAction(isAuthenticated, language);
  const secondary = isAuthenticated
    ? { to: '/app', label: t('sidebar', 'dashboard') }
    : { to: '/login', label: t('nav', 'login') };

  const toggleLanguage = () => {
    setLanguage(language === 'vi' ? 'en' : 'vi');
  };

  return (
    <nav className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
      isLanding 
        ? 'bg-background/95 backdrop-blur-lg border-b border-border/50 shadow-sm' 
        : 'bg-background/95 backdrop-blur-lg border-b border-border'
    }`}>
      <div className="container mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 lg:h-18">
          {/* Logo */}
          <Link 
            to="/" 
            className="flex min-h-11 items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 rounded-lg"
          >
            <BrandIcon className="w-9 h-9 shadow-md transition-transform group-hover:-translate-y-0.5" />
            <span className="font-bold text-xl text-foreground group-hover:text-accent transition-colors">
              invera
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-1">
            <Link 
              to="/#features" 
              className="inline-flex min-h-11 items-center px-4 py-2 text-sm font-semibold text-foreground/80 hover:text-foreground hover:bg-accent/10 rounded-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              {t('nav', 'features')}
            </Link>
            <Link 
              to="/#pricing" 
              className="inline-flex min-h-11 items-center px-4 py-2 text-sm font-semibold text-foreground/80 hover:text-foreground hover:bg-accent/10 rounded-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              {t('nav', 'pricing')}
            </Link>
            <Link 
              to="/#faq" 
              className="inline-flex min-h-11 items-center px-4 py-2 text-sm font-semibold text-foreground/80 hover:text-foreground hover:bg-accent/10 rounded-lg transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
            >
              {t('nav', 'faq')}
            </Link>
          </div>

          {/* Desktop CTA */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={toggleLanguage}
              title={language === 'vi' ? 'Chuyển sang English' : 'Switch to Vietnamese'}
              className="flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded-full bg-background/50 hover:bg-accent/15 border border-border hover:border-accent/40 text-xs font-semibold font-mono tracking-wider transition-all duration-300 shadow-sm hover:shadow-[0_0_12px_rgba(172,66,60,0.15)] text-foreground/90 hover:text-foreground focus:outline-none focus:ring-2 focus:ring-accent/50"
            >
              <Globe className="w-3.5 h-3.5 text-teal-800 dark:text-accent" />
              <span className={language === 'vi' ? 'text-teal-800 dark:text-accent font-bold font-sans' : 'text-muted-foreground'}>VI</span>
              <span aria-hidden className="text-border/60">|</span>
              <span className={language === 'en' ? 'text-teal-800 dark:text-accent font-bold font-sans' : 'text-muted-foreground'}>EN</span>
            </button>
            <Button 
              variant="ghost" 
              size="sm" 
              asChild
              className="h-11 font-semibold hover:text-foreground"
            >
              <Link to={secondary.to}>{secondary.label}</Link>
            </Button>
            <Button 
              variant="accent" 
              size="sm" 
              asChild
              className="h-11 font-semibold text-sidebar shadow-md hover:shadow-lg"
            >
              <Link to={action.to}>{action.label}</Link>
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2.5 text-foreground hover:bg-accent/10 rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            onClick={() => setIsOpen(!isOpen)}
            aria-label={t('sidebar', 'openMenu')}
            aria-expanded={isOpen}
          >
            {isOpen ? (
              <X className="w-6 h-6" />
            ) : (
              <Menu className="w-6 h-6" />
            )}
          </button>
        </div>

        {/* Mobile Menu */}
        {isOpen && (
          <div className="md:hidden py-4 border-t border-border/50 bg-background/98 backdrop-blur-lg animate-fade-in">
            <div className="flex flex-col gap-2">
              <Link 
                to="/#features" 
                className="px-4 py-3 text-sm font-semibold text-foreground hover:bg-accent/10 rounded-lg transition-colors"
                onClick={() => setIsOpen(false)}
              >
                {t('nav', 'features')}
              </Link>
              <Link 
                to="/#pricing" 
                className="px-4 py-3 text-sm font-semibold text-foreground hover:bg-accent/10 rounded-lg transition-colors"
                onClick={() => setIsOpen(false)}
              >
                {t('nav', 'pricing')}
              </Link>
              <Link 
                to="/#faq" 
                className="px-4 py-3 text-sm font-semibold text-foreground hover:bg-accent/10 rounded-lg transition-colors"
                onClick={() => setIsOpen(false)}
              >
                {t('nav', 'faq')}
              </Link>
              <div className="flex flex-col gap-2 pt-4 mt-2 border-t border-border/50">
                <Button 
                  variant="outline" 
                  size="sm" 
                  onClick={() => {
                    toggleLanguage();
                    setIsOpen(false);
                  }}
                  className="h-11 w-full gap-2 font-semibold hover:text-foreground"
                >
                  <Globe className="w-4 h-4" />
                  <span>{language === 'vi' ? 'Chuyển sang English' : 'Switch to Vietnamese'}</span>
                </Button>
                <Button variant="outline" size="sm" asChild className="h-11 w-full font-semibold hover:text-foreground">
                  <Link to={secondary.to}>{secondary.label}</Link>
                </Button>
                <Button variant="accent" size="sm" asChild className="h-11 w-full font-semibold text-sidebar">
                  <Link to={action.to}>{action.label}</Link>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </nav>
  );
};
