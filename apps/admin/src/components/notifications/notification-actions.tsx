"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { BellRing, CheckCheck, Lock, Send } from "lucide-react";
import { Badge, Button, Switch } from "@lalibela/ui";
import { Alert } from "../form-bits";
import { sendJson } from "../post-json";
import { NotificationDetail, type NotificationItem } from "./notification-detail";

/** One inbox row, like BranaPay's messages: unread dot and weight, title, preview and time. Opening it marks it read and shows it in full. */
export function OpenNotification({ item, icon, time, children }: { item: NotificationItem; icon: ReactNode; time: ReactNode; children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const read = item.readAtUtc !== null;
  return (
    <>
      <button type="button" data-unread={read ? undefined : true} aria-haspopup="dialog"
        className="flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--muted)]"
        style={{ border: 0, background: read ? "transparent" : "color-mix(in srgb, var(--lw-accent) 7%, transparent)", cursor: "pointer" }}
        onClick={async () => {
          setOpen(true);
          if (!read) await sendJson(`/api/notifications/inbox/${item.id}/read`);
        }}>
        <span className="relative flex size-9 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--secondary)", color: "var(--primary)" }}>
          {icon}
          {!read ? <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full" style={{ background: "var(--lw-accent)", boxShadow: "0 0 0 2px var(--card)" }} /> : null}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</span>
        <span className="shrink-0" style={{ fontSize: 11.5, color: "var(--muted-foreground)", whiteSpace: "nowrap" }}>{time}</span>
      </button>
      <NotificationDetail item={open ? item : null} onClose={() => { setOpen(false); if (!read) router.refresh(); }} />
    </>
  );
}

export function MarkAllRead() {
  const t = useTranslations("notifications");
  const router = useRouter();
  return <Button variant="secondary" icon={<CheckCheck className="size-4" />} onClick={async () => { await sendJson("/api/notifications/read-all"); router.refresh(); }}>{t("markAllRead")}</Button>;
}

interface Channel { channel: string; enabled: boolean; default: boolean; locked: boolean }
interface EventPreference { event: string; description: string; channels: Channel[] }

/** Rows of notifications, a column of switches per channel; locked ones (in-app, security email) stay on. */
export function PreferencesForm({ events, channels }: { events: EventPreference[]; channels: string[] }) {
  const t = useTranslations("notifications");
  const initial = () => Object.fromEntries(events.flatMap((e) => e.channels.map((c) => [`${e.event}|${c.channel}`, c.enabled])));
  const [saved, setSaved] = useState(initial);
  const [state, setState] = useState(initial);
  const [busy, setBusy] = useState(false);
  const dirty = Object.keys(state).some((k) => state[k] !== saved[k]);

  async function save() {
    setBusy(true);
    const changes = events.flatMap((e) => e.channels.filter((c) => !c.locked).map((c) => ({ event: e.event, channel: c.channel, enabled: state[`${e.event}|${c.channel}`] })));
    const result = changes.length ? await sendJson("/api/notifications/preferences", { changes }, "PUT") : { success: true, message: "" };
    setBusy(false);
    if (result.success) { setSaved(state); toast.success(t("saved")); } else toast.error(result.message);
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="overflow-x-auto rounded-xl border" style={{ borderColor: "var(--border)" }}>
        <table className="w-full" style={{ borderCollapse: "collapse", fontSize: 13 }}>
          <thead>
            <tr style={{ background: "var(--muted)" }}>
              <th scope="col" className="px-4 py-2.5 text-left" style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--muted-foreground)" }}>{t("event")}</th>
              {channels.map((c) => <th scope="col" key={c} className="px-4 py-2.5 text-center" style={{ fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase", color: "var(--muted-foreground)", width: 150 }}>{t(`channel.${c}`)}</th>)}
            </tr>
          </thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.event} style={{ borderTop: "1px solid var(--border)" }}>
                <th scope="row" className="px-4 py-3 text-left" style={{ fontWeight: 500 }}>{e.description}</th>
                {channels.map((channel) => {
                  const c = e.channels.find((x) => x.channel === channel);
                  const key = `${e.event}|${channel}`;
                  return (
                    <td key={channel} className="px-4 py-3 text-center">
                      {!c ? <span title={t("notOffered")} style={{ color: "var(--muted-foreground)" }}>—</span> : c.locked ? (
                        <span className="inline-flex items-center gap-1" style={{ fontSize: 11.5, color: "var(--muted-foreground)" }} title={t("always")}><Lock className="size-3" aria-hidden />{t("always")}</span>
                      ) : (
                        <Switch aria-label={`${e.description}: ${t(`channel.${channel}`)}`} checked={state[key]} onCheckedChange={(v) => setState({ ...state, [key]: v })} />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end gap-2">
        {dirty ? <Button variant="ghost" onClick={() => setState(saved)}>{t("discard")}</Button> : null}
        <Button disabled={busy || !dirty} onClick={() => void save()}>{busy ? t("saving") : t("save")}</Button>
      </div>
    </div>
  );
}

const STORAGE_KEY = "lw-push-subscription-id";

function keyBytes(base64url: string) {
  const padded = (base64url + "=".repeat((4 - (base64url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
}

/** What this browser can do with push, and whether this device is already subscribed. */
async function detectPush(publicKey: string | null): Promise<"unsupported" | "denied" | "off" | "on"> {
  if (!publicKey || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  return subscription && localStorage.getItem(STORAGE_KEY) ? "on" : "off";
}

/** "Notify me on this device": asks permission, subscribes with the platform's key, registers the device. */
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const t = useTranslations("notifications");
  const [status, setStatus] = useState<"checking" | "unsupported" | "denied" | "off" | "on">("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    detectPush(publicKey).then((found) => { if (!cancelled) setStatus(found); });
    return () => { cancelled = true; };
  }, [publicKey]);

  async function turnOn() {
    setError("");
    try {
      if ((await Notification.requestPermission()) !== "granted") { setStatus("denied"); return; }
      const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey!) });
      const result = await sendJson<{ id: string }>("/api/account/push-subscriptions", subscription.toJSON());
      if (!result.success || !result.data) { await subscription.unsubscribe(); setError(result.message || t("pushFailed")); return; }
      localStorage.setItem(STORAGE_KEY, result.data.id);
      setStatus("on");
    } catch {
      setError(t("pushFailed"));
    }
  }

  async function turnOff() {
    const registration = await navigator.serviceWorker.getRegistration("/");
    await (await registration?.pushManager.getSubscription())?.unsubscribe();
    const id = localStorage.getItem(STORAGE_KEY);
    if (id) await sendJson(`/api/account/push-subscriptions/${id}`, undefined, "DELETE");
    localStorage.removeItem(STORAGE_KEY);
    setStatus("off");
  }

  const tone = { on: "success", off: "neutral", denied: "danger", unsupported: "warning", checking: "neutral" } as const;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--secondary)", color: "var(--primary)" }}><BellRing className="size-5" aria-hidden /></span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-2"><strong style={{ fontSize: 14 }}>{t("pushTitle")}</strong><Badge label={t(`pushState.${status}`)} variant={tone[status]} dot /></span>
          <span style={{ fontSize: 12.5, color: "var(--muted-foreground)", lineHeight: 1.5 }}>{t(`pushStatus.${status}`)}</span>
        </div>
        {status === "off" ? <Button onClick={() => void turnOn()}>{t("pushOn")}</Button> : null}
        {status === "on" ? <Button variant="secondary" onClick={() => void turnOff()}>{t("pushOff")}</Button> : null}
      </div>
      {error ? <Alert kind="error">{error}</Alert> : null}
    </div>
  );
}

export function SendTestEmail() {
  const t = useTranslations("notifications");
  const [busy, setBusy] = useState(false);
  return (
    <Button variant="secondary" icon={<Send className="size-4" />} disabled={busy} onClick={async () => {
      setBusy(true);
      const result = await sendJson("/api/notifications/test-email");
      setBusy(false);
      if (result.success) toast.success(result.message || t("testSent")); else toast.error(result.message);
    }}>{t("testEmail")}</Button>
  );
}
