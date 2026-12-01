"use client";

import { useRouter } from "next/navigation";
import { useFormatter, useTranslations } from "next-intl";
import { ArrowRight, Clock } from "lucide-react";
import { Button, Modal } from "@lalibela/ui";

export interface NotificationItem { id: string; title: string; body: string; link: string | null; createdAtUtc: string; readAtUtc: string | null }

/** A link on this admin, as a path; links to anywhere else aren't followed from a notification. */
export const ownPath = (link: string | null) => {
  if (!link) return null;
  try {
    const url = new URL(link, window.location.href);
    return url.origin === window.location.origin ? `${url.pathname}${url.search}` : null;
  } catch {
    return null;
  }
};

/** One notification in full: its title, the whole message, when it came, and the way to what it is about. */
export function NotificationDetail({ item, onClose }: { item: NotificationItem | null; onClose: () => void }) {
  const t = useTranslations("notifications");
  const format = useFormatter();
  const router = useRouter();
  const path = item ? ownPath(item.link) : null;
  return (
    <Modal open={item !== null} onClose={onClose} title={item?.title ?? ""}>
      {item ? (
        <div className="flex flex-col gap-4">
          <p className="flex items-center gap-1.5" style={{ margin: 0, fontSize: 12, color: "var(--muted-foreground)" }}>
            <Clock className="size-3.5" aria-hidden />
            {format.dateTime(new Date(item.createdAtUtc), { dateStyle: "full", timeStyle: "short" })} · {format.relativeTime(new Date(item.createdAtUtc), new Date())}
          </p>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{item.body || t("noBody")}</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>{t("close")}</Button>
            {path ? <Button icon={<ArrowRight className="size-4" />} onClick={() => { onClose(); router.push(path); }}>{t("openLinked")}</Button> : null}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
