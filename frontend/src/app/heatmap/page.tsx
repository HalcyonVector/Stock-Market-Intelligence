"use client";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { MarketMap, moveColour, type MapStock } from "@/components/desk/MarketMap";
import { changeColor, cn, counted, pct } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";

type SectorRow = { name: string; stocks: MapStock[]; cap: number; change: number };

const share = (part: number, whole: number) => {
  const percent = whole > 0 ? (part / whole) * 100 : 0;
  return percent < 1 ? "under 1%" : `${percent.toFixed(0)}%`;
};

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
    <div className="page">
      <PageHeader
        about={
          <>
            {counted(data.total_stocks, "US stock")}. Tile size follows company size, and colour
            shows today&apos;s move.
          </>
        }
      >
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
      </PageHeader>

      <div className="strip">
        <MarketMap sectors={sectors} height={980} />
      </div>

      <section className="strip" aria-labelledby="sector-list">
        <h2 id="sector-list" className="text-base font-bold text-ink-50">
          Sector by sector
        </h2>
        <ul className="mt-1 grid gap-x-10 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((r) => (
            <li
              key={r.name}
              className="flex items-baseline justify-between gap-4 border-b border-base-700 py-3"
            >
              <span>
                <span className="font-semibold text-ink-100">{r.name}</span>
                <span className="block text-sm text-ink-400">
                  {counted(r.stocks.length, "stock")}, {share(r.cap, totalCap)} of the value shown
                </span>
              </span>
              <span className={cn("font-mono text-lg font-semibold", changeColor(r.change))}>
                {pct(r.change)}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
