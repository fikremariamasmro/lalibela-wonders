"use client";

import type { ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TabPanel, Tabs } from "@lalibela/ui";

/** Tabs whose open tab lives in ?tab=, as BranaPay's useTabParam: a link, a reload or Back lands on it. */
export function Tabbed({ label, idPrefix, tabs }: { label: string; idPrefix: string; tabs: { key: string; label: string; content: ReactNode }[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const requested = useSearchParams().get("tab");
  const current = tabs.find((t) => t.key === requested) ?? tabs[0]!;
  return (
    <div className="flex min-w-0 flex-col gap-5">
      <Tabs<string> label={label} idPrefix={idPrefix} value={current.key} items={tabs.map((t) => ({ value: t.key, label: t.label }))}
        onChange={(key) => router.replace(`${pathname}?tab=${key}`, { scroll: false })} />
      <TabPanel idPrefix={idPrefix} value={current.key}>{current.content}</TabPanel>
    </div>
  );
}
