"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { api, hasIdentity } from "@/lib/api";
import type { Market } from "@/lib/market";
import { changeColor, cn, money, pct } from "@/lib/utils";
import { Panel, PanelEmpty } from "./Panel";
import { Sparkline } from "./Sparkline";

const ROWS = 14;
// Shown until the visitor makes a watchlist of their own.
const LARGE_US = "AAPL MSFT NVDA GOOGL AMZN META TSLA AMD NFLX MU CSCO CVX JPM WMT COST LLY".split(
  " ",
);
const LARGE_IN =
  "RELIANCE HDFCBANK TCS INFY ICICIBANK BHARTIARTL SBIN ITC LT HINDUNILVR AXISBANK MARUTI SUNPHARMA TITAN NTPC WIPRO".split(
    " ",
  );
const LARGE: Record<Market, string[]> = {
  US: LARGE_US,
  IN: LARGE_IN,
  GLOBAL: [...LARGE_US.slice(0, 8), ...LARGE_IN.slice(0, 8)],
};

type Quote = { price: number; change_pct: number; currency?: string };

/** Prices the page has already loaded for other panels, by symbol. */
function useLoadedQuotes(market: Market) {
  const discovery = useQuery({
    queryKey: ["discovery", market],
    queryFn: () => api.discovery(market),
  });
  const movers = useQuery({ queryKey: ["movers", market], queryFn: () => api.movers(market) });
  const quotes = new Map<string, Quote>();
  const { gainers = [], losers = [], most_active = [] } = movers.data ?? {};
  for (const q of [...(discovery.data ?? []), ...gainers, ...losers, ...most_active]) {
    quotes.set(q.symbol, { ...quotes.get(q.symbol), ...q });
  }
  return { quotes, ready: !discovery.isLoading && !movers.isLoading };
}

export function WatchPanel({ market, study }: { market: Market; study?: any }) {
  // Only ask for a watchlist when this browser already has an identity.
  const [known, setKnown] = useState(false);
  useEffect(() => setKnown(hasIdentity()), []);
  const lists = useQuery({
    queryKey: ["watchlists"],
    queryFn: () => api.watchlists(),
    enabled: known,
  });
  const mine: string[] = Array.from(
    new Set(
      (lists.data ?? []).flatMap((list: any) => (list.items ?? []).map((i: any) => i.symbol)),
    ),
  );
  const own = mine.length > 0;
  const symbols = (own ? mine : LARGE[market]).slice(0, ROWS);

  // Ask the server only for stocks no other panel has already loaded.
  const { quotes, ready } = useLoadedQuotes(market);
  const missing = ready ? symbols.filter((s) => !quotes.has(s)) : [];
  const extra = useQueries({
    queries: missing.map((s) => ({
      queryKey: ["quote", s],
      queryFn: () => api.quote(encodeURIComponent(s)),
      staleTime: 60_000,
      retry: false,
    })),
  });
  missing.forEach((s, i) => extra[i].data && quotes.set(s, extra[i].data));

  const indian = new Set<string>(
    (study?.stocks ?? []).filter((s: any) => s.market === "IN").map((s: any) => s.symbol),
  );
  const rows = symbols.flatMap((symbol) => {
    const quote = quotes.get(symbol);
    if (quote?.price == null) return [];
    return [{ symbol, quote, currency: quote.currency ?? (indian.has(symbol) ? "INR" : symbol) }];
  });

  return (
    <Panel
      title={own ? "Your watchlist" : "Large companies"}
      note={
        <Link href="/watchlists" className="text-clay-300 underline-offset-2 hover:underline">
          {own ? "Edit" : "Make a watchlist"}
        </Link>
      }
    >
      {rows.length === 0 ? (
        <PanelEmpty loading={!ready || extra.some((q) => q.isLoading)} what="prices" />
      ) : (
        // A long list spreads to the height of the charts beside it.
        <div className="lg:flex-1">
          <table className={cn("w-full text-[13px]", rows.length >= 10 && "lg:h-full")}>
            <thead className="sr-only">
              <tr>
                <th>Stock</th>
                <th>Past year</th>
                <th>Price</th>
                <th>Today</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ symbol, quote, currency }) => (
                <tr key={symbol} className="border-t border-base-700">
                  <th className="max-w-[104px] truncate py-[5px] text-left font-semibold">
                    <Link href={`/stock/${symbol}`} className="hover:text-clay-300">
                      {symbol}
                    </Link>
                  </th>
                  <td className="text-right max-[1819px]:hidden max-lg:table-cell">
                    <Sparkline values={study?.weekly?.paths?.[symbol]} width={56} />
                  </td>
                  <td className="pl-2 text-right font-mono">{money(quote.price, currency)}</td>
                  <td
                    className={cn(
                      "pl-2 text-right font-mono font-semibold",
                      changeColor(quote.change_pct),
                    )}
                  >
                    {pct(quote.change_pct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
