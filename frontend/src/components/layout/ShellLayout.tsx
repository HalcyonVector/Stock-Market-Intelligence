"use client";
import { usePathname } from "next/navigation";
import { Sidebar } from "./Sidebar";
import { TickerTape } from "./TickerTape";
import { ServerStatus } from "./ServerStatus";
import { SiteFooter } from "./SiteFooter";
import { AlertNotifier } from "./AlertNotifier";
import { Toaster } from "@/components/ui/Toaster";

export function ShellLayout({ children }: { children: React.ReactNode }) {
  // The dashboard has its own red strip, so the ticker above it is black there.
  const onDashboard = usePathname() === "/";
  return (
    <div className="xl:flex">
      <Sidebar />
      {/* pt-14 and pb-tabbar clear the phone header and tab bar. */}
      <div className="pb-tabbar flex min-h-screen min-w-0 flex-1 flex-col overflow-x-clip pt-14 xl:pt-0">
        <ServerStatus />
        <TickerTape plain={onDashboard} />
        <main className="flex-1 px-4 py-4 sm:px-6 sm:py-6">{children}</main>
        <SiteFooter />
      </div>
      <AlertNotifier />
      <Toaster />
    </div>
  );
}
