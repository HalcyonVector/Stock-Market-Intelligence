"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { cn, money, pct } from "@/lib/utils";

export function TickerTape({ plain = false }: { plain?: boolean }) {
  const market = useMarket();
  const { data } = useQuery({
    queryKey: ["movers", market],
    queryFn: () => api.movers(market),
  });

  const tickers = [...(data?.gainers ?? []), ...(data?.losers ?? []), ...(data?.most_active ?? [])];

  // Dedupe by symbol
  const seen = new Set<string>();
  const unique = tickers.filter((t) => {
    if (seen.has(t.symbol)) return false;
    seen.add(t.symbol);
    return true;
  });

  if (unique.length === 0) return null;

  // Duplicate for seamless loop
  const items = [...unique, ...unique];

  return (
    <div className={cn("relative z-40 overflow-hidden", plain ? "bg-base-950" : "index-band")}>
      <div className="ticker-scroll flex whitespace-nowrap py-2">
        {items.map((t, i) => (
          <span
            key={`${t.symbol}-${i}`}
            className="inline-flex items-center gap-2 px-4 text-[13px]"
          >
            <span className="font-mono font-semibold text-ink-50">{t.symbol}</span>
            <span className="text-ink-100">{money(t.price, t.currency ?? t.symbol)}</span>
            <span
              className={`font-mono font-semibold ${t.change_pct >= 0 ? "text-emerald-200" : "text-amber-200"}`}
            >
              {pct(t.change_pct)}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
