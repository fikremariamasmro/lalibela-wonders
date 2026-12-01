"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Alert } from "../form-bits";
import { sendJson } from "../post-json";

/** Opens a notification: marks it read, then follows its link if it has one on this admin. */
export function OpenNotification({ id, link, read, children }: { id: string; link: string | null; read: boolean; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <button type="button" data-unread={read ? undefined : true} className="notification-row flex w-full items-start gap-3 text-left"
      onClick={async () => {
        if (!read) await sendJson(`/api/notifications/inbox/${id}/read`);
        if (link && new URL(link, window.location.href).origin === window.location.origin) window.location.assign(link);
        else router.refresh();
      }}>
      <span aria-hidden className="mt-1.5 shrink-0 rounded-full" style={{ width: 8, height: 8, background: read ? "transparent" : "var(--lw-accent)" }} />
      <span className="flex min-w-0 flex-col gap-0.5">{children}</span>
    </button>
  );
}

export function MarkAllRead() {
  const t = useTranslations("notifications");
  const router = useRouter();
  return <button type="button" className="lw-button lw-button-quiet lw-button-small" onClick={async () => { await sendJson("/api/notifications/read-all"); router.refresh(); }}>{t("markAllRead")}</button>;
}

interface Channel { channel: string; enabled: boolean; default: boolean; locked: boolean }
interface EventPreference { event: string; description: string; channels: Channel[] }

/** One switch per event and channel; locked ones (in-app, security email) are shown on and can't change. */
export function PreferencesForm({ events, channels }: { events: EventPreference[]; channels: string[] }) {
  const t = useTranslations("notifications");
  const [state, setState] = useState(() => Object.fromEntries(events.flatMap((e) => e.channels.map((c) => [`${e.event}|${c.channel}`, c.enabled]))));
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save() {
    setBusy(true);
    const changes = events.flatMap((e) => e.channels.filter((c) => !c.locked).map((c) => ({ event: e.event, channel: c.channel, enabled: state[`${e.event}|${c.channel}`] })));
    const result = changes.length ? await sendJson("/api/notifications/preferences", { changes }, "PUT") : { success: true, message: "" };
    setBusy(false);
    setMessage(result.success ? { kind: "success", text: t("saved") } : { kind: "error", text: result.message });
  }

  return (
    <div className="lw-stack">
      {message ? <Alert kind={message.kind}>{message.text}</Alert> : null}
      <div className="lw-table-wrap">
        <table className="lw-table">
          <thead><tr><th scope="col">{t("event")}</th>{channels.map((c) => <th scope="col" key={c}>{t(`channel.${c}`)}</th>)}</tr></thead>
          <tbody>
            {events.map((e) => (
              <tr key={e.event}>
                <th scope="row">{e.description}</th>
                {channels.map((channel) => {
                  const c = e.channels.find((x) => x.channel === channel);
                  if (!c) return <td key={channel} aria-label={t("notOffered")}>—</td>;
                  const key = `${e.event}|${channel}`;
                  return (
                    <td key={channel}>
                      <input type="checkbox" aria-label={`${e.description}: ${t(`channel.${channel}`)}`} checked={state[key]} disabled={c.locked}
                        onChange={(ev) => setState({ ...state, [key]: ev.target.checked })} />
                      {c.locked ? <span className="lw-hint"> {t("always")}</span> : null}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="button" className="lw-button" disabled={busy} onClick={save}>{busy ? t("saving") : t("save")}</button>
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

  return (
    <div className="lw-stack">
      <h2>{t("pushTitle")}</h2>
      <p>{t(`pushStatus.${status}`)}</p>
      {error ? <Alert kind="error">{error}</Alert> : null}
      {status === "off" ? <button type="button" className="lw-button" onClick={turnOn}>{t("pushOn")}</button> : null}
      {status === "on" ? <button type="button" className="lw-button lw-button-quiet" onClick={turnOff}>{t("pushOff")}</button> : null}
    </div>
  );
}

export function RetryDelivery({ id }: { id: string }) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return <button type="button" className="lw-button lw-button-quiet lw-button-small" disabled={busy} onClick={async () => { setBusy(true); await sendJson(`/api/notifications/deliveries/${id}/retry`); router.refresh(); }}>{t("retry")}</button>;
}

export function SendTestEmail() {
  const t = useTranslations("notifications");
  const [message, setMessage] = useState("");
  return (
    <div className="lw-stack">
      <button type="button" className="lw-button lw-button-quiet" onClick={async () => setMessage((await sendJson("/api/notifications/test-email")).message)}>{t("testEmail")}</button>
      {message ? <Alert kind="info">{message}</Alert> : null}
    </div>
  );
}
