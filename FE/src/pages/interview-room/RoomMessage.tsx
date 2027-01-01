import { useRef } from 'react';
import { Link } from 'react-router-dom';

import { InterviewerOrb } from '@/components/orb/InterviewerOrb';
import { Button } from '@/components/ui/button';
import { usePrefersReducedMotion } from '@/lib/motion';
import type { RoomCopy } from './copy';

interface RoomMessageProps {
  state: 'loading' | 'network' | 'notFound';
  copy: RoomCopy;
  onRetry: () => void;
}

/** The whole screen while there is no session to show. */
export function RoomMessage({ state, copy, onRetry }: RoomMessageProps) {
  const silence = useRef(0);
  const reduced = usePrefersReducedMotion();

  if (state === 'loading') {
    return (
      <main role="status" className="flex min-h-[100svh] flex-col items-center justify-center gap-6 bg-background px-4">
        {/* The light orb: this screen is too short-lived to start WebGL for. */}
        <InterviewerOrb state="thinking" level={silence} size={128} tier={reduced ? 'static' : 'css'} />
        <p className="text-foreground">{copy.loading}</p>
      </main>
    );
  }

  const isNetwork = state === 'network';
  return (
    <main className="flex min-h-[100svh] items-center justify-center bg-background px-4">
      <div role="alert" className="max-w-lg text-center">
        <h1 className="text-2xl font-bold text-foreground">{isNetwork ? copy.loadErrorTitle : copy.sessionNotFound}</h1>
        <p className="mt-3 text-muted-foreground">{isNetwork ? copy.loadErrorBody : copy.sessionNotFoundBody}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {isNetwork ? (
            <Button variant="accent" className="h-11 text-sidebar" onClick={onRetry}>{copy.tryAgain}</Button>
          ) : (
            <Button variant="accent" className="h-11 text-sidebar" asChild>
              <Link to="/app/new">{copy.newSession}</Link>
            </Button>
          )}
          <Button variant="outline" className="h-11 hover:text-foreground" asChild>
            <Link to="/app/sessions">{copy.sessionList}</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
