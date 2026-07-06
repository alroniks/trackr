export interface FetchWithRetryOptions extends RequestInit {
  retries?: number;
  retryDelayMs?: number;
}

/**
 * Single point for outbound HTTP calls so rate-limit/backoff logic isn't
 * duplicated per extractor (see AGENTS.md code conventions). Retries on
 * network errors and 429/5xx responses only — 4xx (bad cookies, unknown
 * handle, etc.) is returned as-is so callers can raise a real error message.
 */
export async function fetchWithRetry(
  url: string,
  { retries = 2, retryDelayMs = 1000, ...init }: FetchWithRetryOptions = {}
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, init);
      if ((res.status === 429 || res.status >= 500) && attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
        continue;
      }
      return res;
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await new Promise((resolve) => setTimeout(resolve, retryDelayMs * (attempt + 1)));
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
