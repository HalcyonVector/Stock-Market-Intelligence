"use client";
import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { cn } from "@/lib/utils";
import { CandleChart, type Bar } from "./CandleChart";
import { MarketMap } from "./MarketMap";
import { MarketStrip } from "./MarketStrip";
import { Panel, PanelEmpty } from "./Panel";
import { StockFan } from "./StockFan";
import { WatchPanel } from "./WatchPanel";

const RANGES = [
  { label: "1M", days: 30 },
  { label: "3M", days: 90 },
  { label: "1Y", days: 365 },
];
const INDEX = {
  US: { symbol: "SPY", title: "S&P 500 fund (SPY)" },
  IN: { symbol: "^NSEI", title: "Nifty 50" },
};

function useCandles(symbol: string, days: number) {
  const { data, isLoading } = useQuery({
    queryKey: ["candles", symbol, days],
    queryFn: () => api.candles(encodeURIComponent(symbol), "1d", days),
    staleTime: 30 * 60_000,
  });
  // Days a source has not filled in yet arrive without a close.
  const bars = ((data ?? []) as Bar[]).filter((b) => b.close != null);
  return { bars, isLoading };
}

function RangePicker({ days, onPick }: { days: number; onPick: (days: number) => void }) {
  return (
    <div role="radiogroup" aria-label="Chart range" className="flex gap-1">
      {RANGES.map((r) => (
        <button
          key={r.days}
          role="radio"
          aria-checked={days === r.days}
          onClick={() => onPick(r.days)}
          className={cn(
            "border-b-2 px-2 py-0.5 text-[13px]",
            days === r.days
              ? "border-clay-400 font-semibold text-ink-50"
              : "border-transparent text-ink-400 hover:text-ink-100",
          )}
        >
          {r.label}
        </button>
      ))}
    </div>
  );
}

const range = (bars: Bar[]) => {
  const fmt = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  return `high ${fmt(Math.max(...bars.map((b) => b.high)))}, low ${fmt(Math.min(...bars.map((b) => b.low)))}, last ${fmt(bars[bars.length - 1].close)}`;
};

/** The top of the dashboard: both indices, every tracked stock's year, a
 *  watchlist and the US market map. The Market switch decides which leads. */
export function MarketDesk() {
  const market = useMarket();
  const [days, setDays] = useState(90);
  const lead = market === "IN" ? "IN" : "US";
  const other = lead === "IN" ? "US" : "IN";

  const main = useCandles(INDEX[lead].symbol, days);
  const side = useCandles(INDEX[other].symbol, 90);
  const leadDay = useCandles(INDEX[lead].symbol, 90);
  const study = useQuery({
    queryKey: ["study"],
    queryFn: () => api.study(),
    staleTime: 60 * 60_000,
  });
  const map = useQuery({
    queryKey: ["heatmap"],
    queryFn: () => api.heatmap(),
    staleTime: 60_000,
    enabled: market !== "IN",
  });
  const daily = { [lead]: leadDay.bars, [other]: side.bars } as Record<"US" | "IN", Bar[]>;
  const hasYear = !!study.data?.weekly?.paths && !!study.data?.stocks;

  return (
    <div>
      <MarketStrip market={market} spy={daily.US} nifty={daily.IN} study={study.data} />

      <div className="dash-row grid grid-cols-1 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1.15fr)_minmax(250px,0.8fr)]">
        <section className="min-w-0 bg-[radial-gradient(120%_130%_at_20%_0,#5c2c1a,#2c170f_75%)] px-4 py-3.5 sm:px-5">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className="text-lg font-bold text-ink-50">{INDEX[lead].title}</h2>
            {main.bars.length > 1 && (
              <p className="flex-1 text-xs text-ink-300 max-sm:order-last max-sm:basis-full">
                {range(main.bars)}
              </p>
            )}
            <RangePicker days={days} onPick={setDays} />
          </div>
          {main.bars.length > 1 ? (
            <CandleChart bars={main.bars} height={470} name={INDEX[lead].title} />
          ) : (
            <PanelEmpty loading={main.isLoading} what="price history" />
          )}
        </section>

        <div className="min-w-0">
          <Panel title={INDEX[other].title} note={side.bars.length > 1 ? "past 3 months" : null}>
            {side.bars.length > 1 ? (
              <CandleChart bars={side.bars} height={196} name={INDEX[other].title} marks={1} />
            ) : (
              <PanelEmpty loading={side.isLoading} what="price history" />
            )}
          </Panel>
          <Panel
            title={hasYear ? `All ${study.data.stocks.length} stocks, past year` : "The past year"}
            note={
              <Link href="/study" className="text-clay-300 underline-offset-2 hover:underline">
                Open the study
              </Link>
            }
          >
            {hasYear ? (
              <StockFan study={study.data} height={220} />
            ) : (
              <PanelEmpty loading={study.isLoading} what="yearly study" />
            )}
          </Panel>
        </div>

        <WatchPanel market={market} study={study.data} />
      </div>

      {market !== "IN" && (
        <div className="border-b border-base-700">
          <Panel
            title="US market map"
            note="Tile size is company size, colour is today's move. Indian company sizes aren't in the data."
          >
            {map.data?.sectors ? (
              <MarketMap sectors={map.data.sectors} height={400} />
            ) : (
              <PanelEmpty loading={map.isLoading} what="market map" />
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
