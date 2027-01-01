import { useEffect, useState } from 'react';

import { sessionsApi, type SessionDetail } from '@/lib/api';

/** Loads the session from sessionStorage (set by NewSession after create), or from the API. */
export function useInterviewSession(id: string | undefined) {
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    if (!id) return;
    const cached = sessionStorage.getItem(`session_${id}`);
    if (cached) {
      try {
        setSession(JSON.parse(cached));
        return;
      } catch {
        // Ignore stale cached session JSON and fall back to the API.
      }
    }
    // Fallback: fetch from API
    sessionsApi.get(id).then(setSession).catch(() => {
      setLoadError(true);
    });
  }, [id]);

  return { session, setSession, loadError };
}
