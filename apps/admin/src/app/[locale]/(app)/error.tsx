"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { RotateCw } from "lucide-react";
import { Button, EmptyState } from "@lalibela/ui";

const RELOADED = "lw-reloaded-after-deploy";

/**
 * A page that failed. After a new deploy, a page left open asks for build files that are gone: that is fixed by
 * loading the page again, once, without bothering the person. Anything else shows a calm message and Try again.
 */
export default function PageError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors");
  const stale = /ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Failed to find Server Action/i.test(`${error.name} ${error.message}`);
  useEffect(() => {
    if (stale && !sessionStorage.getItem(RELOADED)) {
      sessionStorage.setItem(RELOADED, "1");
      window.location.reload();
    }
  }, [stale]);
  return (
    <div className="rounded-2xl border p-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <EmptyState title={t("title")} description={error.digest ? t("textWithId", { id: error.digest }) : t("text")}
        action={<Button icon={<RotateCw className="size-4" />} onClick={() => { sessionStorage.removeItem(RELOADED); if (stale) window.location.reload(); else reset(); }}>{t("retry")}</Button>} />
    </div>
  );
}
