import { useEffect, useState } from 'react';

import { sessionsApi, type SessionDetail } from '@/lib/api';

/** No such session, not yours, or not an id at all. Anything else may work on a second try. */
const isNotFound = (error: unknown) => [403, 404, 422].includes((error as { status?: number }).status);

/** Loads the session from sessionStorage (set by NewSession after create), or from the API. */
export function useInterviewSession(id: string | undefined) {
  const [session, setSession] = useState<SessionDetail | null>(null);
  const [loadError, setLoadError] = useState<'notFound' | 'network' | null>(null);

  const load = async () => {
    setLoadError(null);
    try {
      setSession(await sessionsApi.get(id!));
    } catch (error) {
      setLoadError(isNotFound(error) ? 'notFound' : 'network');
    }
  };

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
    void load();
  }, [id]);

  return { session, setSession, loadError, reload: () => void load() };
}
