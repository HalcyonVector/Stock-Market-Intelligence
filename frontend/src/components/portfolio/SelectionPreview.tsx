"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Sparkline } from "@/components/desk/Sparkline";
import { BentoCard } from "@/components/ui/BentoCard";
import { api } from "@/lib/api";
import { changeColor, cn, pct } from "@/lib/utils";

type YearRow = {
  symbol: string;
  sector: string;
  return_pct: number;
  volatility_pct: number;
  max_drawdown_pct: number;
};

/** The chosen stocks' past year, from the weekly study. It costs the server
 *  nothing extra, so it can show before the full analysis is asked for. */
export function SelectionPreview({ symbols }: { symbols: string[] }) {
  const { data } = useQuery({
    queryKey: ["study"],
    queryFn: () => api.study(),
    staleTime: 60 * 60_000,
  });
  const rows = ((data?.stocks ?? []) as YearRow[])
    .filter((s) => symbols.includes(s.symbol))
    .sort((a, b) => b.return_pct - a.return_pct);
  if (!rows.length) return null;

  const mean = rows.reduce((sum, r) => sum + r.return_pct, 0) / rows.length;
  const missing = symbols.length - rows.length;
  return (
    <BentoCard
      span=""
      title="Your selection over the past year"
      subtitle={`The average return was ${pct(mean)}. Press Analyze for the best mix of them and how it holds up in a crash.`}
    >
      <div className="overflow-x-auto">
        <table className="w-full min-w-[520px] text-sm">
          <thead>
            <tr className="border-b border-base-700 text-right text-xs text-ink-400">
              <th className="py-2 text-left font-medium">Stock</th>
              <th className="py-2 text-left font-medium">Sector</th>
              <th className="py-2 font-medium">Past year, weekly</th>
              <th className="py-2 font-medium">Return</th>
              <th className="py-2 font-medium">Volatility</th>
              <th className="py-2 font-medium">Worst fall</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.symbol} className="border-b border-base-700 text-right last:border-0">
                <td className="py-1.5 text-left">
                  <Link
                    href={`/stock/${encodeURIComponent(r.symbol)}`}
                    className="font-semibold text-ink-50 hover:text-clay-300"
                  >
                    {r.symbol}
                  </Link>
                </td>
                <td className="py-1.5 text-left text-ink-400">{r.sector}</td>
                <td className="py-1.5">
                  <Sparkline values={data.weekly?.paths?.[r.symbol]} width={120} />
                </td>
                <td className={cn("py-1.5 font-mono", changeColor(r.return_pct))}>
                  {pct(r.return_pct)}
                </td>
                <td className="py-1.5 font-mono text-ink-200">{r.volatility_pct}%</td>
                <td className="py-1.5 font-mono text-ink-200">{r.max_drawdown_pct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {missing > 0 && (
        <p className="mt-2 text-xs text-ink-400">
          {missing} of your picks {missing === 1 ? "is" : "are"} outside the yearly study, so not
          listed here. The analysis still includes {missing === 1 ? "it" : "them"}.
        </p>
      )}
    </BentoCard>
  );
}
