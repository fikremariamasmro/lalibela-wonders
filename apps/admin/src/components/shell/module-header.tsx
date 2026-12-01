"use client";

import { useParams, usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { TabPanel, Tabs } from "@lalibela/ui";
import { Crumbs } from "./page-header";
import { MODULES, type ModuleDef } from "./navigation";

/**
 * A business module's header and its open tab, as BranaPay's Membership: the breadcrumb, then the module's tabs. Each tab is a page,
 * so the address names it. On a record inside a tab (a tour, a destination) the record's own header takes over.
 */
export function ModuleHeader({ module, permissions, children }: { module: ModuleDef["key"]; permissions: string[]; children: ReactNode }) {
  const t = useTranslations("nav");
  const router = useRouter();
  const pathname = usePathname();
  const { locale } = useParams<{ locale: string }>();
  const def = MODULES.find((m) => m.key === module)!;
  const tabs = def.tabs.filter((tab) => !tab.permission || permissions.includes(tab.permission));
  const current = tabs.find((tab) => pathname === `/${locale}${tab.href}`);
  if (!current) return <>{children}</>;
  // The tabs and their panel share one box, so the tabs stay stuck to the top while the panel scrolls under them.
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <Crumbs crumbs={[{ label: t(module) }]} />
      <div className="flex min-w-0 flex-col gap-5">
        <Tabs<string> label={t(module)} idPrefix={module} value={current.label}
          items={tabs.map((tab) => ({ value: tab.label, label: t(tab.label) }))}
          onChange={(label) => router.push(`/${locale}${tabs.find((tab) => tab.label === label)!.href}`)} />
        <TabPanel idPrefix={module} value={current.label}>{children}</TabPanel>
      </div>
    </div>
  );
}
