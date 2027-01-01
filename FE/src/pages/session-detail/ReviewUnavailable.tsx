import { Link } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import type { ReviewCopy } from './copy';

export function ReviewUnavailable({ state, copy, onRetry }: {
  state: 'notFound' | 'error';
  copy: ReviewCopy;
  onRetry: () => void;
}) {
  const isError = state === 'error';
  return (
    <div role="alert" className="mx-auto max-w-lg py-24 text-center">
      <h1 className="text-2xl font-bold text-foreground">{isError ? copy.errorTitle : copy.notFoundTitle}</h1>
      <p className="mt-3 text-muted-foreground">{isError ? copy.errorBody : copy.notFoundBody}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {isError && <Button variant="accent" className="h-11 text-sidebar" onClick={onRetry}>{copy.retry}</Button>}
        <Button variant="outline" className="h-11 hover:text-foreground" asChild>
          <Link to="/app/sessions">{copy.back}</Link>
        </Button>
      </div>
    </div>
  );
}
