import { ModuleHeader } from "@/components/shell/module-header";
import { requireMe } from "@/lib/session";

/** The module's breadcrumb and tabs above each of its pages. */
export default async function ModuleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const me = await requireMe(locale);
  return (
    <div className="flex min-w-0 flex-col">
      <ModuleHeader module="travel" permissions={me.permissions}>{children}</ModuleHeader>
    </div>
  );
}
