"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Share, X } from "lucide-react";
import { Button } from "@lalibela/ui";

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

const DISMISSED = "lw-install-dismissed";
const QUIET_DAYS = 30;

const standalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const isAppleMobile = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const quiet = () => Number(localStorage.getItem(DISMISSED) ?? 0) > Date.now() - QUIET_DAYS * 86_400_000;

/**
 * Offers to install the admin as an app after sign-in (docs/standards/pwa.md): Chrome, Edge and Android get the browser's
 * install dialog; iPhone and iPad, which have none, get the two taps to make. Not shown once installed, and for 30 days after "Not now".
 */
export function InstallApp() {
  const t = useTranslations("install");
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [apple, setApple] = useState(false);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    if (standalone() || quiet()) return;
    const onPrompt = (e: Event) => { e.preventDefault(); setEvent(e as InstallEvent); setHidden(false); };
    const onInstalled = () => { setEvent(null); setHidden(true); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    // Safari on iPhone and iPad has no install event: show the instructions instead, a little after the page settles.
    const timer = isAppleMobile() ? window.setTimeout(() => { setApple(true); setHidden(false); }, 2500) : undefined;
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); window.clearTimeout(timer); };
  }, []);

  if (hidden || (!event && !apple)) return null;

  function later() {
    localStorage.setItem(DISMISSED, String(Date.now()));
    setHidden(true);
  }
  async function install() {
    if (!event) return;
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "dismissed") later(); else setHidden(true);
    setEvent(null);
  }

  return (
    <aside role="dialog" aria-labelledby="install-title" className="fixed z-40 flex gap-3 rounded-2xl border p-4 shadow-xl"
      style={{ background: "var(--card)", borderColor: "var(--border)", left: 12, right: 12, maxWidth: 420, marginInline: "auto",
        bottom: "calc(12px + env(safe-area-inset-bottom, 0px))" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the app's own icon */}
      <img src="/icons/icon-192.png" alt="" width={48} height={48} className="shrink-0 rounded-xl" />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-2">
          <strong id="install-title" style={{ fontSize: 14 }}>{t("title")}</strong>
          <button type="button" aria-label={t("close")} onClick={later} className="rounded-md p-1" style={{ color: "var(--muted-foreground)" }}><X className="size-4" /></button>
        </div>
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.5, color: "var(--muted-foreground)" }}>{t("text")}</p>
        {event ? (
          <div className="flex gap-2">
            <Button icon={<Download className="size-4" />} onClick={() => void install()}>{t("install")}</Button>
            <Button variant="ghost" onClick={later}>{t("later")}</Button>
          </div>
        ) : (
          <p className="flex flex-wrap items-center gap-1" style={{ margin: 0, fontSize: 12.5, fontWeight: 600 }}>
            {t.rich("apple", { share: () => <Share className="inline size-4" aria-label={t("shareIcon")} /> })}
          </p>
        )}
      </div>
    </aside>
  );
}
