"use client";

import { useEffect, useRef, useState } from "react";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, options: Record<string, unknown>) => string;
      reset: (id?: string) => void;
      remove: (id: string) => void;
    };
  }
}

let siteKey: Promise<string | null> | null = null;
const loadKey = () => (siteKey ??= fetch("/api/config").then((r) => r.json()).then((c: { turnstileSiteKey: string | null }) => c.turnstileSiteKey).catch(() => null));
let script: Promise<void> | null = null;
const loadScript = () => (script ??= new Promise<void>((resolve, reject) => {
  const s = document.createElement("script");
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  s.async = true;
  s.onload = () => resolve();
  s.onerror = () => reject(new Error("turnstile"));
  document.head.appendChild(s);
}));

/**
 * Cloudflare's check that a person is sending the form (docs/standards/security.md). Shows nothing when the environment
 * has no site key (local, tests). `resetKey` changing (after a refused send) asks for a fresh token.
 */
export function Turnstile({ locale, onToken, resetKey }: { locale: string; onToken: (token: string | null) => void; resetKey?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const widget = useRef<string | null>(null);
  const [key, setKey] = useState<string | null>(null);

  useEffect(() => { void loadKey().then(setKey); }, []);
  useEffect(() => {
    if (!key || !box.current) return;
    let cancelled = false;
    void loadScript().then(() => {
      if (cancelled || !box.current || !window.turnstile) return;
      widget.current = window.turnstile.render(box.current, {
        sitekey: key, language: locale, appearance: "interaction-only",
        callback: (token: string) => onToken(token), "expired-callback": () => onToken(null), "error-callback": () => onToken(null),
      });
    }).catch(() => onToken(null));
    return () => { cancelled = true; if (widget.current && window.turnstile) window.turnstile.remove(widget.current); widget.current = null; };
  }, [key, locale, onToken]);
  useEffect(() => { if (resetKey && widget.current && window.turnstile) window.turnstile.reset(widget.current); }, [resetKey]);

  return key ? <div ref={box} className="lw-turnstile" /> : null;
}
