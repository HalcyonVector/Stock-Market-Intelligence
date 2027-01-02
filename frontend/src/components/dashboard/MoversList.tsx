"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useMarket } from "@/lib/market";
import { BentoCard } from "@/components/ui/BentoCard";
import { Segmented } from "@/components/ui/Segmented";
import { Sparkline } from "@/components/desk/Sparkline";
import { changeColor, cn, money, pct } from "@/lib/utils";

type View = "move" | "volume";
const VIEWS: { id: View; label: string }[] = [
  { id: "move", label: "Largest moves" },
  { id: "volume", label: "Most traded" },
];
const ROWS = 9;

const volumeRatio = (q: any) => (q.avg_volume ? q.volume / q.avg_volume : 0);

function MoversTable({
  title,
  rows,
  paths,
}: {
  title: string;
  rows: any[];
  paths?: Record<string, (number | null)[]>;
}) {
  return (
    <table className="w-full text-[13px]">
      <thead>
        <tr className="text-right text-xs text-ink-400">
          <th className="pb-1 text-left text-sm font-semibold text-ink-50">{title}</th>
          <th className="pb-1 font-normal">Price</th>
          <th className="pb-1 font-normal">Today</th>
          <th className="pb-1 font-normal" title="Today's volume against its average">
            Volume
          </th>
          <th className="pb-1 font-normal max-sm:hidden lg:max-[1439px]:hidden">Past year</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((q) => (
          <tr key={q.symbol} className="border-t border-base-700 text-right font-mono">
            <th className="max-w-[110px] truncate py-[5px] text-left font-semibold">
              <Link href={`/stock/${q.symbol}`} className="hover:text-clay-300" title={q.symbol}>
                {q.symbol}
              </Link>
            </th>
            <td className="pl-2">{money(q.price, q.currency ?? q.symbol)}</td>
            <td className={cn("pl-2 font-semibold", changeColor(q.change_pct ?? 0))}>
              {pct(q.change_pct ?? 0)}
            </td>
            <td className="pl-2 text-ink-300">
              {volumeRatio(q) > 0 ? `${volumeRatio(q).toFixed(1)}x` : ""}
            </td>
            <td className="pl-2 max-sm:hidden lg:max-[1439px]:hidden">
              <Sparkline values={paths?.[q.symbol]} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Rising and falling side by side, or the busiest stocks in the same two columns. */
export function MoversList() {
  const market = useMarket();
  const [view, setView] = useState<View>("move");
  const { data, dataUpdatedAt, isError, refetch } = useQuery({
    queryKey: ["movers", market],
    queryFn: () => api.movers(market),
  });
  const { data: study } = useQuery({
    queryKey: ["study"],
    queryFn: () => api.study(),
    staleTime: 60 * 60_000,
  });

  const active: any[] = data?.most_active ?? [];
  const half = Math.min(ROWS, Math.ceil(active.length / 2));
  const tables =
    view === "move"
      ? [
          { title: "Rising", rows: (data?.gainers ?? []).slice(0, ROWS) },
          { title: "Falling", rows: (data?.losers ?? []).slice(0, ROWS) },
        ]
      : [
          { title: "Most traded", rows: active.slice(0, half) },
          { title: "Next most traded", rows: active.slice(half, half * 2) },
        ];

  return (
    <BentoCard
      error={isError && !data}
      onRetry={() => refetch()}
      updatedAt={dataUpdatedAt}
      title="Market movers"
      action={<Segmented label="Movers view" options={VIEWS} value={view} onPick={setView} />}
    >
      {!data ? (
        <p className="py-6 text-center text-sm text-ink-400">Loading today&apos;s moves...</p>
      ) : (
        <div className="grid gap-x-10 gap-y-5 md:grid-cols-2">
          {tables.map((t) => (
            <MoversTable key={t.title} {...t} paths={study?.weekly?.paths} />
          ))}
        </div>
      )}
    </BentoCard>
  );
}
