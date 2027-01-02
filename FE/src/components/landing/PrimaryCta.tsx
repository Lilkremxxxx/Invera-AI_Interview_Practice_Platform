import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { useAuthContext } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { getLandingCopy } from './copy';
import { primaryAction } from './primary-action';

export function PrimaryCta() {
  const { isAuthenticated } = useAuthContext();
  const { language } = useLanguage();
  const { to, label } = primaryAction(isAuthenticated, language);

  return (
    <div>
      <Button size="xl" className="w-full bg-sidebar text-white hover:bg-sidebar/90 focus-visible:ring-sidebar sm:w-auto" asChild>
        <Link to={to}>
          {label}
          <ArrowRight aria-hidden />
        </Link>
      </Button>
      {!isAuthenticated && <p className="mt-3 text-sm">{getLandingCopy(language).trialNote}</p>}
    </div>
  );
}
