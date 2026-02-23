import { QueryClient, QueryFunction, focusManager } from "@tanstack/react-query";

focusManager.setEventListener((handleFocus) => {
  const onVisibilityChange = () => handleFocus(document.visibilityState === 'visible');
  document.addEventListener('visibilitychange', onVisibilityChange);
  return () => document.removeEventListener('visibilitychange', onVisibilityChange);
});

async function throwIfResNotOk(res: Response) {
  if (!res.ok) {
    const text = (await res.text()) || res.statusText;
    throw new Error(`${res.status}: ${text}`);
  }
}

export async function apiRequest(
  method: string,
  url: string,
  data?: unknown | undefined,
): Promise<Response> {
  const res = await fetch(url, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data ? JSON.stringify(data) : undefined,
    credentials: "include",
  });

  await throwIfResNotOk(res);
  return res;
}

type UnauthorizedBehavior = "returnNull" | "throw";
export const getQueryFn: <T>(options: {
  on401: UnauthorizedBehavior;
}) => QueryFunction<T> =
  ({ on401: unauthorizedBehavior }) =>
  async ({ queryKey }) => {
    const res = await fetch(queryKey.join("/") as string, {
      credentials: "include",
    });

    if (unauthorizedBehavior === "returnNull" && res.status === 401) {
      return null;
    }

    await throwIfResNotOk(res);
    return await res.json();
  };

export interface AiRequestOptions {
  userId?: string | null;
  guestToken?: string | null;
  onLimitReached?: (remaining: number, limit: number) => void;
  onUsageUpdate?: (remaining: number, limit: number) => void;
}

export async function aiRequest(
  url: string,
  data: Record<string, unknown>,
  options: AiRequestOptions = {}
): Promise<Response> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (options.userId) headers['X-User-Id'] = options.userId;
  if (options.guestToken) headers['X-Guest-Token'] = options.guestToken;

  const body = { ...data };
  if (options.userId) body.userId = options.userId;
  if (options.guestToken) body.guestToken = options.guestToken;

  const res = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    credentials: "include",
  });

  if (res.status === 429) {
    const errData = await res.json().catch(() => ({}));
    const aiUsage = errData.aiUsage || {};
    options.onLimitReached?.(aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
    throw new AiLimitError(errData.message || "AI limit reached", aiUsage.remaining ?? 0, aiUsage.limit ?? 0);
  }

  const usageHeader = res.headers.get('X-AI-Usage');
  if (usageHeader) {
    try {
      const usage = JSON.parse(usageHeader);
      if (typeof usage.remaining === 'number' && typeof usage.limit === 'number') {
        options.onUsageUpdate?.(usage.remaining, usage.limit);
      }
    } catch {}
  }

  return res;
}

export class AiLimitError extends Error {
  remaining: number;
  limit: number;
  constructor(message: string, remaining: number, limit: number) {
    super(message);
    this.name = 'AiLimitError';
    this.remaining = remaining;
    this.limit = limit;
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      queryFn: getQueryFn({ on401: "throw" }),
      refetchInterval: false,
      refetchOnWindowFocus: false,
      staleTime: 30000,
      retry: false,
    },
    mutations: {
      retry: false,
    },
  },
});
