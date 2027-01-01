"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { BentoCard } from "@/components/ui/BentoCard";

const PARTS = ["momentum", "sentiment", "attention", "risk"] as const;
const ROWS = 10;

/** The model's highest composite scores, with the parts that made each one. */
export function OpportunityRadar() {
  const market = useMarket();
  const { data, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["discovery", market],
    queryFn: () => api.discovery(market),
  });
  const rows = (data ?? []).slice(0, ROWS);

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      title="Highest scores"
      subtitle="Out of 100. Model output, not advice"
    >
      {rows.length === 0 ? (
        <p className="py-4 text-sm text-ink-400">Loading scores...</p>
      ) : (
        <table className="w-full text-[13px]">
          <thead>
            <tr className="text-right text-xs text-ink-400">
              <th className="pb-1 text-left font-normal">Stock</th>
              <th className="pb-1 font-normal">Score</th>
              {PARTS.map((p) => (
                <th key={p} className="pb-1 pl-1 font-normal capitalize">
                  {p}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.symbol} className="border-t border-base-700 text-right font-mono">
                <th className="max-w-[92px] truncate py-[5px] text-left font-semibold">
                  <Link href={`/stock/${r.symbol}`} className="hover:text-clay-300">
                    {r.symbol}
                  </Link>
                </th>
                <td className="pr-2 font-bold">{r.opportunity.toFixed(1)}</td>
                {PARTS.map((p) => {
                  const value = r.scores?.[p];
                  const tint = value == null ? 0 : Math.max(0, Math.min(0.75, (value - 25) / 70));
                  return (
                    <td
                      key={p}
                      className="pr-2"
                      style={{ background: `rgb(184 89 47 / ${tint.toFixed(2)})` }}
                    >
                      {value == null ? "" : value.toFixed(0)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </BentoCard>
  );
}
