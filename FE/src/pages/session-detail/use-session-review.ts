import { useQuery } from '@tanstack/react-query';

import { sessionsApi, type SessionDetail } from '@/lib/api';
import { isRetryable, pollInterval, reviewState } from './review-model';

export function useSessionReview(id: string | undefined) {
  const { data: session, isLoading, error, refetch } = useQuery<SessionDetail>({
    queryKey: ['session', id],
    queryFn: () => sessionsApi.get(id!),
    enabled: !!id,
    retry: (failures, cause) => failures < 3 && isRetryable(cause),
    refetchInterval: (query) => pollInterval(query.state.data),
  });

  return { session, state: reviewState({ session, isLoading, error }), reload: () => void refetch() };
}
