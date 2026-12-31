export const TALENT_TURNSTILE_ACTION = 'talent_register';

export function turnstileAllowedHosts(){
  const hosts=['takeachefhome.com','www.takeachefhome.com'];
  if(process.env.VERCEL_ENV!=='production')for(const host of [process.env.VERCEL_URL,process.env.VERCEL_BRANCH_URL,'localhost'])if(host)hosts.push(host.toLowerCase());
  return hosts;
}
export type TurnstileResult = 'verified' | 'invalid' | 'unavailable';

export async function verifyTalentTurnstile(
  token: unknown,
  secret: string | undefined,
  hostnames: readonly string[],
  fetcher: typeof fetch = fetch,
  expectedAction: string = TALENT_TURNSTILE_ACTION
): Promise<TurnstileResult> {
  if (!secret) return 'unavailable';
  if (typeof token !== 'string' || !token.trim() || token.length > 2048) return 'invalid';
  try {
    const response = await fetcher('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ secret, response: token }),
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (!response.ok) return 'unavailable';
    const result = await response.json();
    if (result.success !== true) {
      const errors = result['error-codes'];
      return Array.isArray(errors) && errors.some((code: string) =>
        ['internal-error', 'invalid-input-secret', 'missing-input-secret'].includes(code))
        ? 'unavailable' : 'invalid';
    }
    return result.action === expectedAction &&
      typeof result.hostname === 'string' &&
      hostnames.includes(result.hostname.toLowerCase())
      ? 'verified' : 'invalid';
  } catch {
    return 'unavailable';
  }
}
