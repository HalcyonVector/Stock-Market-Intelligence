"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, Smartphone } from "lucide-react";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { MarketSwitch } from "@/components/ui/MarketSwitch";
import { cn } from "@/lib/utils";
import { DeviceSyncDialog } from "./DeviceSync";
import { Logo } from "./Logo";
import { PhoneNav } from "./PhoneNav";
import { NAV_GROUPS, isActive } from "./nav";

/** Every page in one row across the top, so the charts get the full width. */
export function TopBar() {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <PhoneNav onSearch={() => setSearchOpen(true)} onSync={() => setSyncOpen(true)} />

      <header className="sticky top-0 z-50 hidden flex-wrap items-center gap-x-5 border-b border-base-700 bg-base-950 px-5 lg:flex">
        <div className="flex h-12 items-center gap-4">
          <Logo />
          <MarketSwitch />
        </div>
        <nav
          aria-label="Main"
          className="order-last flex basis-full flex-wrap min-[1720px]:order-none min-[1720px]:basis-auto"
        >
          {NAV_GROUPS.flatMap((group) => group.items).map(({ href, label }) => {
            const active = isActive(href, pathname);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "whitespace-nowrap border-b-[3px] px-2.5 pb-2 pt-1.5 text-sm first:-ml-2.5 min-[1720px]:pb-3 min-[1720px]:pt-3.5 min-[1720px]:first:ml-0",
                  active
                    ? "border-clay-400 font-semibold text-ink-50"
                    : "border-transparent text-ink-300 hover:text-ink-50",
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <button
            onClick={() => setSearchOpen(true)}
            aria-label="Search stocks and pages"
            className="flex items-center gap-2 rounded border border-base-700 px-3 py-1.5 text-[13px] text-ink-300 hover:border-clay-400 hover:text-ink-50"
          >
            <Search size={15} aria-hidden /> Search
            <kbd className="font-sans text-xs text-ink-500">Ctrl K</kbd>
          </button>
          <button
            onClick={() => setSyncOpen(true)}
            aria-label="Use on another device"
            title="Use on another device"
            className="grid h-8 w-8 place-items-center rounded text-ink-300 hover:bg-base-800 hover:text-ink-50"
          >
            <Smartphone size={16} aria-hidden />
          </button>
        </div>
      </header>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <DeviceSyncDialog open={syncOpen} onClose={() => setSyncOpen(false)} />
    </>
  );
}
