"use client";
import { useMemo, useState } from "react";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn } from "@/lib/utils";

type Row = {
  symbol: string;
  market: "US" | "IN";
  sector: string | null;
  sector_index: string | null;
  from: string;
  to: string;
  return_pct: number;
  market_pct: number;
  sector_pct: number | null;
  stock_pct: number;
};
type Data = { rows: Row[]; skipped: string[]; benchmarks: Record<string, string> };

const PARTS = [
  { key: "market", label: "Market", color: "#60a5fa" },
  { key: "sector", label: "Sector", color: "#f59e0b" },
  { key: "stock", label: "Stock", color: "#2dd4bf" },
] as const;
const signed = (v: number, d = 1) => `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`;

/** A year's return split into what the market did, what the sectors added, and
 *  what the individual stocks added. */
export function Attribution({
  data,
  strategies,
  symbols,
  held,
}: {
  data: Data;
  strategies: Record<string, any>;
  symbols: string[];
  held: Record<string, number> | null;
}) {
  const options = [
    ...(held ? [["held", "My holdings"]] : []),
    ["equal_weight", "Equal weight"],
    ...Object.entries(strategies)
      .filter(([k]) => k !== "equal_weight")
      .map(([k, s]) => [k, s.name]),
  ] as [string, string][];
  const [choice, setChoice] = useState<string | null>(null);
  const mix = choice && options.some(([k]) => k === choice) ? choice : options[0][0];

  const { rows, total, parts } = useMemo(() => {
    const raw = (r: Row) =>
      mix === "held"
        ? // Today's value / growth = what was held at the start of the year.
          (held?.[r.symbol] ?? 0) / (1 + r.return_pct / 100)
        : (strategies[mix]?.weights?.[symbols.indexOf(r.symbol)] ?? 0);
    const sum = data.rows.reduce((a, r) => a + raw(r), 0) || 1;
    const rows = data.rows
      .map((r) => {
        const w = raw(r) / sum;
        return {
          ...r,
          w,
          c: { market: w * r.market_pct, sector: w * (r.sector_pct ?? 0), stock: w * r.stock_pct },
          total: w * r.return_pct,
        };
      })
      .filter((r) => r.w > 0.002)
      .sort((a, b) => b.total - a.total);
    const parts = { market: 0, sector: 0, stock: 0 };
    for (const r of rows) for (const p of PARTS) parts[p.key] += r.c[p.key];
    return { rows, parts, total: rows.reduce((a, r) => a + r.total, 0) };
  }, [data, strategies, symbols, held, mix]);

  // Running total: market first, then sector, then stock, ending at the return.
  const steps = PARTS.reduce<
    { key: string; label: string; color: string; from: number; to: number }[]
  >((acc, p) => {
    const from = acc.length ? acc[acc.length - 1].to : 0;
    return [...acc, { ...p, from, to: from + parts[p.key] }];
  }, []);
  const ends = [0, ...steps.map((s) => s.to)];
  const lo = Math.min(...ends),
    hi = Math.max(...ends),
    span = hi - lo || 1;
  const X = (v: number) => ((v - lo) / span) * 100;

  const reach = Math.max(
    ...rows.map((r) =>
      Math.max(
        PARTS.reduce((a, p) => a + Math.max(0, r.c[p.key]), 0),
        PARTS.reduce((a, p) => a + Math.max(0, -r.c[p.key]), 0),
      ),
    ),
    0.1,
  );
  const noSector = data.rows.filter((r) => r.sector_pct == null).map((r) => r.symbol);
  const bench = Object.values(data.benchmarks).join(" and ");

  return (
    <BentoCard
      span="col-span-12"
      title="Where did the return come from?"
      subtitle="Last 12 months, split into the market, the sectors and the stocks themselves"
    >
      <div className="mb-5 flex flex-wrap gap-1 text-xs" role="group" aria-label="Weights">
        {options.map(([k, label]) => (
          <button
            key={k}
            onClick={() => setChoice(k)}
            aria-pressed={mix === k}
            className={cn(
              "rounded-md px-2.5 py-1",
              mix === k ? "bg-white/10 text-ink-100" : "text-ink-400 hover:text-ink-200",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[1fr_1.25fr]">
        <div>
          <p className="font-mono text-4xl font-semibold tracking-tight text-ink-100">
            {signed(total)}
          </p>
          <p className="mt-1 max-w-[46ch] text-[13px] leading-relaxed text-ink-300">
            The {bench} alone would have given {signed(parts.market)}. The sectors{" "}
            {parts.sector >= 0 ? "added" : "took away"} {Math.abs(parts.sector).toFixed(1)} points
            and the choice of stocks within them {parts.stock >= 0 ? "added" : "took away"}{" "}
            {Math.abs(parts.stock).toFixed(1)}.
          </p>
          <div
            className="relative mt-5 space-y-1.5"
            role="img"
            aria-label={`Market ${signed(parts.market)}, sector ${signed(parts.sector)}, stock ${signed(parts.stock)}, total ${signed(total)}`}
          >
            <div
              className="absolute inset-y-0 w-px bg-white/25"
              style={{ left: `calc(4.5rem + (100% - 8.5rem) * ${X(0) / 100})` }}
            />
            {steps.map((s) => (
              <div key={s.key} className="grid grid-cols-[4.5rem_1fr_4rem] items-center text-xs">
                <span className="text-ink-400">{s.label}</span>
                <div className="relative h-6">
                  <div
                    className="absolute inset-y-0 rounded-[3px]"
                    style={{
                      left: `${X(Math.min(s.from, s.to))}%`,
                      width: `${Math.max(0.6, X(Math.max(s.from, s.to)) - X(Math.min(s.from, s.to)))}%`,
                      background: s.color,
                    }}
                  />
                </div>
                <span className="text-right font-mono text-ink-100">{signed(s.to - s.from)}</span>
              </div>
            ))}
            <div className="grid grid-cols-[4.5rem_1fr_4rem] items-center text-xs">
              <span className="text-ink-200">Total</span>
              <div className="relative h-6">
                <div
                  className="absolute inset-y-1 rounded-[3px] bg-ink-200"
                  style={{
                    left: `${X(Math.min(0, total))}%`,
                    width: `${Math.max(0.6, Math.abs(X(total) - X(0)))}%`,
                  }}
                />
              </div>
              <span className="text-right font-mono font-semibold text-ink-100">
                {signed(total)}
              </span>
            </div>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs text-ink-400">Points each stock added, by part</p>
          <ul className="space-y-1">
            {rows.map((r) => {
              let left = 50,
                right = 50;
              return (
                <li
                  key={r.symbol}
                  className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-2 text-xs"
                  title={`${r.symbol}: ${signed(r.return_pct)} = market ${signed(r.market_pct)}${r.sector_pct != null ? `, ${r.sector_index} ${signed(r.sector_pct)}` : ""}, stock ${signed(r.stock_pct)}. Weight ${(r.w * 100).toFixed(1)}%`}
                >
                  <span className="truncate font-mono text-ink-200">{r.symbol}</span>
                  <div className="relative h-3.5">
                    <div className="absolute inset-y-[-2px] left-1/2 w-px bg-white/20" />
                    {PARTS.map((p) => {
                      const v = r.c[p.key],
                        w = (Math.abs(v) / reach) * 50;
                      if (w < 0.2) return null;
                      const at = v >= 0 ? right : left - w;
                      if (v >= 0) right += w;
                      else left -= w;
                      return (
                        <div
                          key={p.key}
                          className="absolute inset-y-0"
                          style={{ left: `${at}%`, width: `${w}%`, background: p.color }}
                        />
                      );
                    })}
                  </div>
                  <span
                    className={cn(
                      "text-right font-mono",
                      r.total >= 0 ? "text-ink-100" : "text-crimson-300",
                    )}
                  >
                    {signed(r.total)}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      <p className="mt-5 max-w-[95ch] text-[11px] leading-relaxed text-ink-500">
        Market is the {bench} price return. Sector is the S&amp;P 500 sector fund or Nifty sector
        index minus the market. Stock is the rest. Price returns only, so dividends are excluded;
        weights are set at the start of the year and left alone.
        {mix !== "held" &&
          mix !== "equal_weight" &&
          " This mix was optimised on the same year, so its stock part is flattering by design."}
        {mix === "held" && " Assumes you held today's shares all year."}
        {noSector.length > 0 &&
          ` No sector index for ${noSector.join(", ")}, so that part sits under Stock.`}
        {data.skipped.length > 0 &&
          ` Left out for lack of a full year: ${data.skipped.join(", ")}.`}
      </p>
    </BentoCard>
  );
}
