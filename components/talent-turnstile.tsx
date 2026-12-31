'use client';

import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

type TurnstileClient = {
  render: (container: HTMLElement, options: {
    sitekey: string; action: string; callback: (token: string) => void;
    'expired-callback': () => void; 'error-callback': () => void;
    'timeout-callback': () => void; appearance: 'always' | 'interaction-only';
    size: 'flexible'; 'response-field': boolean;
  }) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

const client = () => (window as Window & { turnstile?: TurnstileClient }).turnstile;
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

export default function TalentTurnstile({ onToken, resetVersion, action='talent_register' }: {
  onToken: (token: string) => void; resetVersion: number; action?: 'talent_register'|'account_signup'|'account_recovery';
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<'loading' | 'checking' | 'verified' | 'error'>('loading');

  useEffect(() => {
    if (!ready || !siteKey || !container.current) return;
    const api = client();
    if (!api) { setStatus('error'); return; }
    let active = true;
    setStatus('checking');
    try {
      widget.current = api.render(container.current, {
        sitekey: siteKey, action, appearance: 'always',
        size: 'flexible', 'response-field': false,
        callback: token => { if (active) { onToken(token); setStatus('verified'); } },
        'expired-callback': () => { if (active) { onToken(''); setStatus('checking'); if (widget.current) api.reset(widget.current); } },
        'timeout-callback': () => { if (active) { onToken(''); setStatus('error'); } },
        'error-callback': () => { if (active) { onToken(''); setStatus('error'); } },
      });
    } catch { setStatus('error'); }
    return () => { active = false; if (widget.current) api.remove(widget.current); widget.current = null; };
  }, [ready, onToken, action]);

  useEffect(() => {
    if (resetVersion === 0) return;
    onToken('');
    if (widget.current) { setStatus('checking'); client()?.reset(widget.current); }
  }, [resetVersion, onToken]);

  if (!siteKey) return <p role="alert" className="text-sm text-red-700">Account security is temporarily unavailable. Please try again later.</p>;
  return <div className="space-y-2">
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
      strategy="afterInteractive" onReady={() => setReady(true)}
      onError={() => { onToken(''); setStatus('error'); }} />
    <div ref={container} className="min-h-[65px] w-full" />
    <p className="text-sm text-slate-600" role="status">{status === 'verified' ? 'Security check completed.' : status === 'error' ? 'Security check unavailable. Please retry.' : 'Complete the security check to continue.'}</p>
    {status === 'error' && <button type="button" className="text-sm font-bold underline" onClick={() => {
      onToken('');
      if (widget.current && client()) { setStatus('checking'); client()?.reset(widget.current); }
      else window.location.reload();
    }}>Retry security check</button>}
  </div>;
}
