"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { counted, groupDigits, pct } from "@/lib/utils";

const link = "text-ink-200 underline-offset-4 hover:text-ink-50 hover:underline";

/** What the visitor has going in the other tools, in one line. */
export function YourDesk({ market }: { market: string }) {
  const currency = market === "IN" ? "INR" : "USD";
  const paper = useQuery({ queryKey: ["paper"], queryFn: api.paperAccount, staleTime: 60_000 });
  const alerts = useQuery({ queryKey: ["alerts"], queryFn: api.alerts, staleTime: 60_000 });
  const lists = useQuery({
    queryKey: ["watchlists"],
    queryFn: api.watchlists,
    staleTime: 60_000,
  });
  const account = paper.data?.accounts?.[currency];
  const waiting = alerts.data?.filter((a) => !a.triggered).length;

  return (
    <nav aria-label="Your tools" className="flex flex-wrap gap-x-6 gap-y-1 text-[13px]">
      <Link href="/paper" className={link}>
        Paper account
        {account &&
          ` ${currency === "INR" ? "₹" : "$"}${groupDigits(account.equity, currency)} (${pct(account.total_return_pct)})`}
      </Link>
      <Link href="/alerts" className={link}>
        {waiting ? `${counted(waiting, "alert")} waiting` : "Set a price alert"}
      </Link>
      <Link href="/watchlists" className={link}>
        {lists.data?.length ? counted(lists.data.length, "watchlist") : "Start a watchlist"}
      </Link>
      <Link href="/backtest" className={link}>
        Test a strategy
      </Link>
      <Link href="/portfolio" className={link}>
        Build a portfolio
      </Link>
    </nav>
  );
}
