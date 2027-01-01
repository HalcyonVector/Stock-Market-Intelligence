"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { BentoCard } from "@/components/ui/BentoCard";
import { changeColor, cn, pct } from "@/lib/utils";

/** Each sector's average move as a bar from zero, with its breadth and momentum. */
export function SectorHeatmap() {
  const market = useMarket();
  const { data, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["sectors", market],
    queryFn: () => api.sectors(market),
  });
  const sectors = [...(data ?? [])]
    .sort((a: any, b: any) => (b.avg_change ?? 0) - (a.avg_change ?? 0))
    .slice(0, 12);
  const widest = Math.max(0.5, ...sectors.map((s: any) => Math.abs(s.avg_change ?? 0)));

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      title="Sectors today"
      subtitle="Average move, and a 0 to 100 momentum score"
    >
      <table className="w-full table-fixed text-[13px]">
        <thead>
          <tr className="text-xs text-ink-400">
            <th className="w-[34%] pb-1 text-left font-normal">Sector</th>
            <th className="pb-1 text-right font-normal">Move</th>
            <th className="w-[17%] pb-1 text-right font-normal">Rising</th>
            <th className="w-[21%] pb-1 text-right font-normal">Momentum</th>
          </tr>
        </thead>
        <tbody>
          {sectors.map((s: any) => {
            const change = s.avg_change ?? 0;
            const share = (Math.abs(change) / widest) * 50;
            return (
              <tr key={s.sector} className="border-t border-base-700">
                <th className="truncate py-1.5 pr-2 text-left font-medium" title={s.sector}>
                  {s.sector}
                </th>
                <td className="relative">
                  <span className="absolute inset-y-0 left-1/2 border-l border-ink-700" />
                  <span
                    className={cn(
                      "absolute inset-y-[5px]",
                      change >= 0 ? "bg-emerald-600" : "bg-crimson-600",
                    )}
                    style={{ left: change >= 0 ? "50%" : `${50 - share}%`, width: `${share}%` }}
                  />
                  <span
                    className={cn(
                      "relative block font-mono font-semibold",
                      change >= 0 ? "pr-[54%] text-right" : "pl-[54%] text-left",
                      changeColor(change),
                    )}
                  >
                    {pct(change)}
                  </span>
                </td>
                <td className="text-right font-mono text-ink-300">
                  {s.advancers ?? 0}/{s.constituents}
                </td>
                <td className="text-right font-mono font-semibold">{s.momentum}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </BentoCard>
  );
}
