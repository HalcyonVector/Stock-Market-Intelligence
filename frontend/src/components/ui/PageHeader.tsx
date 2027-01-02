"use client";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, isActive } from "@/components/layout/nav";

/** The top of every page. The title is the page's name in the menu, so the two
 *  always match. Children sit on the right: switches, buttons and links. */
export function PageHeader({
  about,
  children,
}: {
  about: React.ReactNode;
  children?: React.ReactNode;
}) {
  const pathname = usePathname();
  const page = NAV_GROUPS.flatMap((g) => g.items).find((i) => isActive(i.href, pathname));
  return (
    <header className="strip flex flex-wrap items-center justify-between gap-x-8 gap-y-3">
      <div className="min-w-0 max-w-[80ch]">
        <h1 className="text-2xl font-bold text-ink-50">{page?.label}</h1>
        <p className="mt-0.5 text-sm text-ink-400">{about}</p>
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}
