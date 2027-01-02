"use client";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { fearGreed, fearGreedLabel } from "@/lib/fearGreed";
import type { Market } from "@/lib/market";
import { pct } from "@/lib/utils";
import type { Bar } from "./CandleChart";

type Cell = { label: string; value: string; change?: number; note?: string };

/** A full row on phones and small tablets, a tall first column on wider ones. */
const LEAD_CELL = "max-sm:col-span-2 sm:max-[879px]:col-span-3 min-[880px]:max-[1499px]:row-span-2";

/** Last close, and its change from the close before. */
function indexCell(label: string, bars?: Bar[]): Cell {
  if (!bars || bars.length < 2) return { label, value: "..." };
  const last = bars[bars.length - 1].close;
  const before = bars[bars.length - 2].close;
  return {
    label,
    value: last.toLocaleString("en-US", { maximumFractionDigits: last > 5000 ? 0 : 2 }),
    change: (last / before - 1) * 100,
  };
}

/** The red band across the top: the market in seven figures. Until there is
 *  room for one row, the leading index takes its own row or column, so the other six always fill
 *  an even block. */
export function MarketStrip({
  market,
  spy,
  nifty,
  study,
}: {
  market: Market;
  spy?: Bar[];
  nifty?: Bar[];
  study?: any;
}) {
  const { data: discovery } = useQuery({
    queryKey: ["discovery", market],
    queryFn: () => api.discovery(market),
  });
  const { data: movers } = useQuery({
    queryKey: ["movers", market],
    queryFn: () => api.movers(market),
  });
  const { data: trending } = useQuery({
    queryKey: ["trending", market],
    queryFn: () => api.trending(market),
  });

  const rising = (discovery ?? []).filter((s: any) => s.change_pct > 0).length;
  const gauge = fearGreed(movers, trending).score;
  const median = (m: "US" | "IN") =>
    study?.[m]?.median_return_pct != null ? pct(study[m].median_return_pct) : "...";

  const sp500 = indexCell("S&P 500 fund", spy);
  const nifty50 = indexCell("Nifty 50", nifty);

  const cells: Cell[] = [
    ...(market === "IN" ? [nifty50, sp500] : [sp500, nifty50]),
    {
      label: "Rising today",
      value: discovery ? `${rising} of ${discovery.length}` : "...",
      note: "stocks",
    },
    { label: "Fear and greed", value: movers ? String(gauge) : "...", note: fearGreedLabel(gauge) },
    {
      label: "Nifty follows S&P",
      value: study?.index_cues ? `${study.index_cues.all_days_same_direction_pct}%` : "...",
      note: "of next sessions",
    },
    { label: "US median, past year", value: median("US") },
    { label: "India median, past year", value: median("IN") },
  ];

  return (
    <dl className="index-band grid grid-cols-2 overflow-hidden text-ink-50 sm:grid-cols-3 min-[880px]:grid-cols-4 min-[1500px]:grid-cols-7">
      {cells.map((c, i) => (
        <div
          key={c.label}
          className={`-ml-px -mt-px flex min-w-0 flex-col justify-center border-l border-t border-ink-50/15 px-4 py-2 ${i === 0 ? LEAD_CELL : ""}`}
        >
          <dt className="truncate text-xs text-ink-100">{c.label}</dt>
          <dd className="flex flex-wrap items-baseline gap-x-2">
            <span
              className={`font-mono text-xl font-bold leading-tight ${i === 0 ? "max-[1499px]:text-3xl" : ""}`}
            >
              {c.value}
            </span>
            {c.change != null && (
              <span
                className={`font-mono text-[13px] font-semibold ${c.change >= 0 ? "text-emerald-200" : "text-amber-200"}`}
              >
                {pct(c.change)}
              </span>
            )}
            {c.note && <span className="text-xs text-ink-100">{c.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
