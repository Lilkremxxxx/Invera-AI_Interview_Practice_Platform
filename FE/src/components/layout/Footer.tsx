import { Link } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';
import { BrandIcon } from '@/components/layout/BrandIcon';

export const Footer = () => {
  const { t } = useLanguage();
  return (
    <footer className="border-t border-sidebar-border bg-sidebar text-muted-foreground">
      <div className="container mx-auto px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12">
          {/* Brand */}
          <div className="col-span-1 md:col-span-2">
            <Link to="/" className="mb-4 inline-flex min-h-11 items-center gap-2 text-foreground">
              <BrandIcon className="w-8 h-8" />
              <span className="font-bold text-xl">invera</span>
            </Link>
            <p className="max-w-md">
              {t('footer', 'tagline')}
            </p>
          </div>

          {/* Links */}
          <div>
            <h2 className="mb-2 font-semibold text-foreground">{t('footer', 'product')}</h2>
            <ul>
              <li>
                <Link to="/#features" className="inline-flex min-h-11 min-w-11 items-center rounded-md hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                  {t('footer', 'features')}
                </Link>
              </li>
              <li>
                <Link to="/#pricing" className="inline-flex min-h-11 min-w-11 items-center rounded-md hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                  {t('footer', 'pricing')}
                </Link>
              </li>
              <li>
                <Link to="/#faq" className="inline-flex min-h-11 min-w-11 items-center rounded-md hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                  {t('footer', 'faq')}
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h2 className="mb-2 font-semibold text-foreground">{t('footer', 'company')}</h2>
            <ul>
              <li>
                <Link to="/about" className="inline-flex min-h-11 min-w-11 items-center rounded-md hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                  {t('footer', 'about')}
                </Link>
              </li>
              <li>
                <Link to="/contact" className="inline-flex min-h-11 min-w-11 items-center rounded-md hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                  {t('footer', 'contact')}
                </Link>
              </li>
              <li>
                <Link to="/privacy" className="inline-flex min-h-11 min-w-11 items-center rounded-md hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                  {t('footer', 'privacy')}
                </Link>
              </li>
              <li>
                <Link to="/terms" className="inline-flex min-h-11 min-w-11 items-center rounded-md hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring">
                  {t('footer', 'terms')}
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 border-t border-sidebar-border pt-8 text-center text-sm">
          <p>&copy; {new Date().getFullYear()} invera. {t('footer', 'copyright')}</p>
        </div>
      </div>
    </footer>
  );
};
