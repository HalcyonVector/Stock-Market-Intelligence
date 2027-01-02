"use client";
import { useState } from "react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { CandleChart, type Bar } from "@/components/desk/CandleChart";
import { PanelEmpty } from "@/components/desk/Panel";
import { Segmented } from "@/components/ui/Segmented";
import { api } from "@/lib/api";
import { changeColor, cn, pct } from "@/lib/utils";

const RANGES = [
  { id: 7, label: "1W", span: "over a week" },
  { id: 30, label: "1M", span: "over a month" },
  { id: 90, label: "3M", span: "over three months" },
  { id: 180, label: "6M", span: "over six months" },
  { id: 365, label: "1Y", span: "over a year" },
];

/** Daily candles and volume, drawn the same way as the index on the dashboard. */
export function PriceChart({ symbol }: { symbol: string }) {
  const [days, setDays] = useState(90);
  const { data, isLoading } = useQuery({
    queryKey: ["candles", symbol, days],
    queryFn: () => api.candles(symbol, "1d", days),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });
  // Days a source has not filled in yet arrive without a close.
  const bars = ((data ?? []) as Bar[]).filter((b) => b.close != null);
  const change = bars.length > 1 ? (bars[bars.length - 1].close / bars[0].close - 1) * 100 : 0;

  return (
    <>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-ink-400">
          {bars.length > 1 && (
            <>
              <span className={cn("font-semibold", changeColor(change))}>{pct(change)}</span>{" "}
              {RANGES.find((r) => r.id === days)?.span}
            </>
          )}
        </p>
        <Segmented label="Chart range" options={RANGES} value={days} onPick={setDays} />
      </div>
      {bars.length > 1 ? (
        <CandleChart bars={bars} height={380} name={symbol} />
      ) : (
        <PanelEmpty loading={isLoading} what="price history" />
      )}
    </>
  );
}
