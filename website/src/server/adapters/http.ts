/** `ambiguous` means the provider may have acted, so money calls must not be repeated blindly. */
export class ProviderError extends Error {
  constructor(readonly provider: string, readonly status: number, readonly ambiguous: boolean, message: string) { super(`${provider}: ${message}`); this.name = "ProviderError"; }
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function call<T>(provider: string, url: string, init: RequestInit, o: { retries?: number; timeoutMs?: number; baseDelayMs?: number } = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    let error: ProviderError;
    try {
      const res = await fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(o.timeoutMs ?? 10_000) });
      const text = await res.text();
      if (res.ok) {
        try { return (text ? JSON.parse(text) : null) as T; } catch { throw new ProviderError(provider, res.status, true, "reply was not JSON"); }
      }
      // Provider replies can hold personal data, so only the status is kept.
      error = new ProviderError(provider, res.status, res.status >= 500, `HTTP ${res.status}`);
    } catch (e) {
      error = e instanceof ProviderError ? e : new ProviderError(provider, 0, true, e instanceof Error ? e.name : "network error");
    }
    const again = error.status === 429 || error.status >= 500 || error.status === 0;
    if (!again || attempt >= (o.retries ?? 0)) throw error;
    await pause((o.baseDelayMs ?? 300) * 2 ** attempt);
  }
}
/** Reads a setting that a chosen production driver cannot work without. */
export function need(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`${name} is required by the selected driver`);
  return v;
}
