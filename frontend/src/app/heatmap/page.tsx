"use client";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { MarketMap, moveColour, type MapStock } from "@/components/desk/MarketMap";
import { changeColor, cn, counted, pct } from "@/lib/utils";

type SectorRow = { name: string; stocks: MapStock[]; cap: number; change: number };

export default function HeatmapPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["heatmap"],
    queryFn: () => api.heatmap(),
    staleTime: 60_000,
  });

  if (isError && !data) {
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-center">
        <p className="text-sm text-ink-400">Couldn&apos;t load the heatmap right now.</p>
        <button
          onClick={() => refetch()}
          className="rounded-lg border border-white/10 px-4 py-1.5 text-sm text-ink-300 hover:bg-white/5"
        >
          Retry
        </button>
      </div>
    );
  }

  if (isLoading || !data) {
    return (
      <div className="flex h-[60vh] items-center justify-center">
        <Loader2 className="animate-spin text-clay-400" size={32} />
      </div>
    );
  }

  const sectors = data.sectors as Record<string, MapStock[]>;
  const rows: SectorRow[] = Object.entries(sectors)
    .filter(([, stocks]) => stocks.length > 0)
    .map(([name, stocks]) => ({
      name,
      stocks,
      cap: stocks.reduce((sum, s) => sum + (s.market_cap || 0), 0),
      change: stocks.reduce((sum, s) => sum + (s.change_pct || 0), 0) / stocks.length,
    }))
    .sort((a, b) => b.cap - a.cap);
  const totalCap = rows.reduce((sum, r) => sum + r.cap, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-ink-50">Market Heatmap</h1>
          <p className="text-sm text-ink-400">
            {counted(data.total_stocks, "US stock")}. Tile size follows company size, and colour
            shows today&apos;s move.
          </p>
        </div>
        <div className="w-56 text-xs text-ink-300">
          <div
            className="h-3"
            style={{
              background: `linear-gradient(to right, ${[-3, -1.5, -0.5, 0, 0.5, 1.5, 3].map(moveColour).join(", ")})`,
            }}
          />
          <div className="mt-1 flex justify-between">
            <span>-3% or less</span>
            <span>0%</span>
            <span>+3% or more</span>
          </div>
        </div>
      </div>

      <div className="grid items-start gap-x-8 gap-y-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
        <MarketMap sectors={sectors} height={720} />

        <table className="w-full text-sm">
          <thead>
            <tr className="text-right text-xs text-ink-400">
              <th className="pb-1 text-left font-normal">Sector</th>
              <th className="pb-1 pl-3 font-normal">Move</th>
              <th className="pb-1 pl-3 font-normal">Stocks</th>
              <th className="pb-1 pl-3 font-normal">Value share</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.name} className="border-t border-base-700 text-right font-mono">
                <th className="py-1.5 text-left font-medium">{r.name}</th>
                <td className={cn("font-semibold", changeColor(r.change))}>{pct(r.change)}</td>
                <td>{r.stocks.length}</td>
                <td className="pr-px">
                  {totalCap > 0 ? ((r.cap / totalCap) * 100).toFixed(0) : 0}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
