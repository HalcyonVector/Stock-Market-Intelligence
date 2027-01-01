"use client";
import { usePathname } from "next/navigation";
import { TopBar } from "./TopBar";
import { TickerTape } from "./TickerTape";
import { ServerStatus } from "./ServerStatus";
import { SiteFooter } from "./SiteFooter";
import { AlertNotifier } from "./AlertNotifier";
import { Toaster } from "@/components/ui/Toaster";

export function ShellLayout({ children }: { children: React.ReactNode }) {
  // The dashboard opens with its own strip and movers table.
  const onDashboard = usePathname() === "/";
  return (
    <>
      {/* pt-14 and pb-tabbar clear the phone header and tab bar. */}
      <div className="pt-14 xl:pt-0">
        <ServerStatus />
      </div>
      <TopBar />
      <div className="pb-tabbar flex min-h-screen min-w-0 flex-col overflow-x-clip">
        {!onDashboard && <TickerTape />}
        <main className="flex-1 px-4 py-4 sm:px-6 sm:py-6">{children}</main>
        <SiteFooter />
      </div>
      <AlertNotifier />
      <Toaster />
    </>
  );
}
