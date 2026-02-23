import { useCallback } from 'react';
import { useAppStore } from '@/lib/store';
import { aiRequest, AiLimitError } from '@/lib/queryClient';

export function useAiRequest() {
  const { user, guestToken, setAiLimitReached, setAiUsage } = useAppStore();

  const makeAiRequest = useCallback(
    async (url: string, data: Record<string, unknown> = {}) => {
      return aiRequest(url, data, {
        userId: user?.id || null,
        guestToken: guestToken || null,
        onLimitReached: (remaining, limit) => {
          setAiUsage(remaining, limit);
          setAiLimitReached(true);
        },
        onUsageUpdate: (remaining, limit) => {
          setAiUsage(remaining, limit);
        },
      });
    },
    [user?.id, guestToken, setAiLimitReached, setAiUsage]
  );

  return { makeAiRequest, AiLimitError };
}
