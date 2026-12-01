"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/** A menu link that marks itself as the current page, also on the pages under it (a tour under Tours). Done in the
 * browser, so the header can be built once for every page and the pages stay cacheable. */
export function NavLink({ href, current, children }: { href: string; current?: boolean; children: ReactNode }) {
  const path = usePathname();
  const here = current ?? (path === href || path.startsWith(`${href}/`));
  return <a href={href} aria-current={here ? "page" : undefined}>{children}</a>;
}
