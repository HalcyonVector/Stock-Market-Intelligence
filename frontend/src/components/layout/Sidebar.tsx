"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen, Search, Smartphone } from "lucide-react";
import { CommandPalette } from "@/components/ui/CommandPalette";
import { MarketSwitch } from "@/components/ui/MarketSwitch";
import { cn } from "@/lib/utils";
import { DeviceSyncDialog } from "./DeviceSync";
import { Logo } from "./Logo";
import { PhoneNav } from "./PhoneNav";
import { NAV_GROUPS, isActive } from "./nav";

const COLLAPSE_KEY = "si_sidebar_collapsed";

function NavLinks({ expanded }: { expanded: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Main" className="flex-1 overflow-y-auto px-2.5 py-2">
      {NAV_GROUPS.map((group) => (
        <div
          key={group.title}
          className={cn(!expanded && "border-t border-base-700 py-1.5 first:border-t-0")}
        >
          {expanded && (
            <p className="px-3 pb-1 pt-3 text-xs text-ink-400 [@media(max-height:960px)]:pb-0 [@media(max-height:960px)]:pt-1.5">
              {group.title}
            </p>
          )}
          <ul aria-label={group.title} className="space-y-0.5">
            {group.items.map(({ href, icon: Icon, label }) => {
              const active = isActive(href, pathname);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-label={label}
                    aria-current={active ? "page" : undefined}
                    title={expanded ? undefined : label}
                    className={cn(
                      "flex h-9 items-center gap-3 rounded px-3 text-[15px] [@media(max-height:960px)]:h-[34px] [@media(max-height:870px)]:h-[30px]",
                      !expanded && "justify-center",
                      active ? "chosen" : "text-ink-200 hover:bg-base-700 hover:text-ink-50",
                    )}
                  >
                    <Icon size={18} aria-hidden className="shrink-0" />
                    {expanded && <span className="whitespace-nowrap">{label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

/** Every page down the left on wide screens; phones and tablets get PhoneNav. */
export function Sidebar() {
  const [expanded, setExpanded] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [syncOpen, setSyncOpen] = useState(false);

  // Remember the collapsed state between visits.
  useEffect(() => {
    try {
      if (localStorage.getItem(COLLAPSE_KEY) === "1") setExpanded(false);
    } catch {
      /* ignore */
    }
  }, []);
  const toggleExpanded = () => {
    try {
      localStorage.setItem(COLLAPSE_KEY, expanded ? "1" : "0");
    } catch {
      /* ignore */
    }
    setExpanded(!expanded);
  };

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

  const tool = cn(
    "flex h-9 w-full items-center gap-3 rounded px-3 text-sm text-ink-300 hover:bg-base-700 hover:text-ink-50",
    !expanded && "justify-center",
  );
  const ToggleIcon = expanded ? PanelLeftClose : PanelLeftOpen;

  return (
    <>
      <PhoneNav onSearch={() => setSearchOpen(true)} onSync={() => setSyncOpen(true)} />

      <aside
        className={cn(
          "sticky top-0 z-50 hidden h-dvh shrink-0 flex-col border-r border-base-700 bg-base-950 xl:flex",
          expanded ? "w-56" : "w-[68px]",
        )}
      >
        <div className={cn("flex h-14 items-center", expanded ? "px-5" : "justify-center")}>
          <Logo short={!expanded} />
        </div>

        <div className="space-y-2.5 border-b border-base-700 px-2.5 pb-3">
          {expanded && <MarketSwitch />}
          <button
            onClick={() => setSearchOpen(true)}
            aria-label="Search stocks and pages"
            title={expanded ? undefined : "Search (Ctrl K)"}
            className={cn(tool, "border border-base-700 bg-base-900 hover:border-clay-400")}
          >
            <Search size={17} aria-hidden className="shrink-0" />
            {expanded && (
              <>
                Search
                <kbd className="ml-auto font-sans text-xs text-ink-400">Ctrl K</kbd>
              </>
            )}
          </button>
        </div>

        <NavLinks expanded={expanded} />

        <div className="space-y-0.5 border-t border-base-700 px-2.5 py-2">
          <button
            onClick={() => setSyncOpen(true)}
            aria-label="Use on another device"
            title={expanded ? undefined : "Use on another device"}
            className={tool}
          >
            <Smartphone size={18} aria-hidden className="shrink-0" />
            {expanded && "Other devices"}
          </button>
          <button
            onClick={toggleExpanded}
            aria-label={expanded ? "Collapse the menu" : "Expand the menu"}
            aria-expanded={expanded}
            title={expanded ? undefined : "Expand the menu"}
            className={tool}
          >
            <ToggleIcon size={18} aria-hidden className="shrink-0" />
            {expanded && "Collapse"}
          </button>
        </div>
      </aside>

      <CommandPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
      <DeviceSyncDialog open={syncOpen} onClose={() => setSyncOpen(false)} />
    </>
  );
}
