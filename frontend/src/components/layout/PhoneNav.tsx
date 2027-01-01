"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MoreHorizontal, Search, Smartphone, X } from "lucide-react";
import { MarketSwitch } from "@/components/ui/MarketSwitch";
import { cn } from "@/lib/utils";
import { Logo } from "./Logo";
import { NAV_GROUPS, TABS, isActive } from "./nav";

type Props = { onSearch: () => void; onSync: () => void };

/** Phones and tablets: a header, a tab bar, and a drawer with every page. */
export function PhoneNav({ onSearch, onSync }: Props) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const inTabs = TABS.some((t) => isActive(t.href, pathname));
  const tab = "flex h-14 flex-col items-center justify-center gap-0.5 border-t-[3px] text-xs";
  const drawerButton =
    "flex w-full items-center gap-3 rounded px-3 py-2.5 text-sm text-ink-300 hover:bg-base-800";

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 flex h-14 items-center justify-between border-b border-base-700 bg-base-950 px-4 xl:hidden">
        <Logo />
        <div className="flex items-center gap-1">
          <MarketSwitch compact />
          <button
            onClick={onSearch}
            aria-label="Search stocks and pages"
            className="grid h-10 w-10 place-items-center rounded text-ink-200 hover:bg-base-800"
          >
            <Search size={19} aria-hidden />
          </button>
        </div>
      </header>

      <nav
        aria-label="Quick"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-base-700 bg-base-950 pb-[env(safe-area-inset-bottom)] xl:hidden"
      >
        <div className="grid grid-cols-5">
          {TABS.map(({ href, icon: Icon, label }) => {
            const active = isActive(href, pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  tab,
                  active
                    ? "border-clay-400 bg-base-700 font-semibold text-ink-50"
                    : "border-transparent text-ink-300",
                )}
              >
                <Icon size={20} aria-hidden />
                {label}
              </Link>
            );
          })}
          <button
            onClick={() => setOpen(true)}
            aria-label="All pages"
            aria-expanded={open}
            className={cn(
              tab,
              open || !inTabs
                ? "border-clay-400 bg-base-700 font-semibold text-ink-50"
                : "border-transparent text-ink-300",
            )}
          >
            <MoreHorizontal size={20} aria-hidden />
            More
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              key="scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 z-[60] bg-black/60 xl:hidden"
            />
            <motion.aside
              key="drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Navigation"
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "tween", duration: 0.22 }}
              className="fixed inset-y-0 left-0 z-[70] flex w-64 flex-col overscroll-contain border-r border-base-700 bg-base-950 xl:hidden"
            >
              <div className="flex items-center justify-between border-b border-base-700 px-4 py-3">
                <Logo />
                <button
                  onClick={() => setOpen(false)}
                  aria-label="Close navigation"
                  className="grid h-9 w-9 place-items-center rounded text-ink-200 hover:bg-base-800"
                >
                  <X size={18} aria-hidden />
                </button>
              </div>
              <nav aria-label="Main" className="flex-1 overflow-y-auto px-2 py-3">
                {NAV_GROUPS.map((group) => (
                  <div key={group.title} className="mb-3">
                    <p className="px-3 pb-1 text-xs text-ink-500">{group.title}</p>
                    {group.items.map(({ href, icon: Icon, label }) => {
                      const active = isActive(href, pathname);
                      return (
                        <Link
                          key={href}
                          href={href}
                          onClick={() => setOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={cn(
                            "flex items-center gap-3 rounded px-3 py-2 text-sm",
                            active
                              ? "bg-base-700 font-semibold text-ink-50"
                              : "text-ink-200 hover:bg-base-800",
                          )}
                        >
                          <Icon size={18} aria-hidden className="shrink-0 text-ink-400" />
                          {label}
                        </Link>
                      );
                    })}
                  </div>
                ))}
              </nav>
              <div className="border-t border-base-700 px-2 py-2">
                <button
                  onClick={() => {
                    setOpen(false);
                    onSync();
                  }}
                  aria-label="Use on another device"
                  className={drawerButton}
                >
                  <Smartphone size={18} aria-hidden /> Other devices
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
