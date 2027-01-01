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

      <header className="sticky top-0 z-50 hidden bg-base-950 xl:block">
        <div className="flex h-14 items-center gap-5 px-5">
          <Logo />
          <MarketSwitch />
          <button
            onClick={() => setSearchOpen(true)}
            aria-label="Search stocks and pages"
            className="ml-auto flex h-9 w-full max-w-md items-center gap-2 rounded border border-base-700 bg-base-900 px-3 text-sm text-ink-300 hover:border-clay-400 hover:text-ink-50"
          >
            <Search size={16} aria-hidden />
            Search any stock or page
            <kbd className="ml-auto font-sans text-xs text-ink-400">Ctrl K</kbd>
          </button>
          <button
            onClick={() => setSyncOpen(true)}
            aria-label="Use on another device"
            className="flex h-9 items-center gap-2 whitespace-nowrap rounded border border-base-700 px-3 text-sm text-ink-300 hover:border-clay-400 hover:text-ink-50"
          >
            <Smartphone size={16} aria-hidden /> Other devices
          </button>
        </div>
        <nav aria-label="Main" className="flex items-end border-b-4 border-[#b01228] px-3">
          {NAV_GROUPS.map((group) => (
            <ul
              key={group.title}
              aria-label={group.title}
              className="flex grow items-end justify-around gap-0.5 border-l border-base-700 px-1.5 first:border-l-0"
            >
              {group.items.map(({ href, icon: Icon, label }) => {
                const active = isActive(href, pathname);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex h-10 items-center gap-2 whitespace-nowrap rounded-t px-2 text-[13px] min-[1400px]:px-2.5 min-[1760px]:text-[15px] min-[1500px]:text-sm",
                        active
                          ? "bg-[#b01228] font-bold text-ink-50"
                          : "text-ink-200 hover:bg-base-700 hover:text-ink-50",
                      )}
                    >
                      <Icon size={17} aria-hidden className="hidden shrink-0 min-[1760px]:block" />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          ))}
        </nav>
      </header>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <DeviceSyncDialog open={syncOpen} onClose={() => setSyncOpen(false)} />
    </>
  );
}
