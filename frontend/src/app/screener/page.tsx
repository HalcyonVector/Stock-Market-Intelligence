"use client";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Filter, Play, Loader2, RotateCcw } from "lucide-react";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { useMarket } from "@/lib/market";
import { cn, pct, changeColor, money } from "@/lib/utils";

interface Row {
  symbol: string;
  name: string | null;
  sector: string | null;
  price: number;
  currency: string;
  change_pct: number;
  volume_ratio: number | null;
  rsi: number | null;
  pe: number | null;
  market_cap: number | null;
  close_date: string | null; // set when the price is an earlier close, not live
}
interface Result {
  ready: boolean;
  refreshing: boolean;
  as_of: string | null;
  rows: Row[];
  total: number;
  missing: Record<string, number>;
}

interface Filters {
  change_pct_min: string;
  change_pct_max: string;
  rsi_min: string;
  rsi_max: string;
  volume_ratio_min: string;
  pe_min: string;
  pe_max: string;
  market_cap_min: string;
  market_cap_max: string;
  sector: string;
}

const EMPTY: Filters = {
  change_pct_min: "",
  change_pct_max: "",
  rsi_min: "",
  rsi_max: "",
  volume_ratio_min: "",
  pe_min: "",
  pe_max: "",
  market_cap_min: "",
  market_cap_max: "",
  sector: "",
};

const PRESETS: { label: string; filters: Partial<Filters> }[] = [
  { label: "Oversold (RSI < 30)", filters: { rsi_max: "30" } },
  { label: "Overbought (RSI > 70)", filters: { rsi_min: "70" } },
  { label: "Volume Surge (>2x)", filters: { volume_ratio_min: "2" } },
  { label: "Value (P/E < 15)", filters: { pe_max: "15" } },
  { label: "Mega Cap (>200B)", filters: { market_cap_min: "200" } },
  { label: "Big Gainers (>3%)", filters: { change_pct_min: "3" } },
];

// The sector names the rest of the app uses (backend adapters/sectors.py).
const SECTORS = [
  "",
  "Technology",
  "Healthcare",
  "Financial Services",
  "Consumer Cyclical",
  "Consumer Defensive",
  "Industrials",
  "Communication Services",
  "Energy",
  "Materials",
  "Utilities",
  "Real Estate",
];

const METRIC_NAMES: Record<string, string> = {
  change_pct: "price change",
  rsi: "RSI",
  volume_ratio: "volume ratio",
  pe: "P/E",
  market_cap: "market cap",
};

const toParams = (f: Filters) =>
  Object.fromEntries(
    Object.entries(f)
      .filter(([, v]) => v !== "")
      .map(([k, v]) => [k, k === "sector" ? v : Number(v)]),
  );

const cap = (v: number | null) =>
  v == null
    ? "—"
    : v >= 1e12
      ? `$${(v / 1e12).toFixed(2)}T`
      : `$${(v / 1e9).toFixed(v < 1e10 ? 1 : 0)}B`;

function FilterInput({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
}) {
  return (
    <div>
      <label className="block text-[10px] uppercase tracking-wider text-ink-500 mb-1">
        {label}
      </label>
      <input
        aria-label={label}
        type="number"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs outline-none placeholder:text-ink-600 focus:border-crimson-500/40 font-mono"
      />
    </div>
  );
}

export default function ScreenerPage() {
  const [filters, setFilters] = useState<Filters>(EMPTY);
  const [activeFilters, setActiveFilters] = useState<Record<string, any> | null>(null);

  const market = useMarket();
  const { data, isPending, isFetching, isError, refetch } = useQuery<Result>({
    queryKey: ["screener", market, activeFilters],
    queryFn: () => api.screener({ market, ...activeFilters }),
    enabled: activeFilters !== null,
    staleTime: 60_000,
    // While the server is fetching newer prices, check back for them.
    refetchInterval: (q) =>
      q.state.data?.ready === false ? 5_000 : q.state.data?.refreshing ? 15_000 : 120_000,
  });

  const set = (k: keyof Filters) => (v: string) => setFilters((f) => ({ ...f, [k]: v }));
  const run = () => setActiveFilters(toParams(filters));
  const applyPreset = (preset: Partial<Filters>) => {
    const f = { ...EMPTY, ...preset };
    setFilters(f);
    setActiveFilters(toParams(f));
  };

  const waiting = activeFilters !== null && !isError && (isPending || !data?.ready);
  const results = data?.rows ?? [];
  const missing = Object.entries(data?.missing ?? {});
  const unknown = missing.filter(([, n]) => n === data?.total).map(([k]) => METRIC_NAMES[k] ?? k);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Filter size={24} className="text-crimson-400" /> Stock Screener
        </h1>
        <p className="text-sm text-ink-500">
          Filter 198 US and Indian stocks by price move, momentum, volume, valuation and size
        </p>
      </div>

      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => applyPreset(p.filters)}
            className="rounded-lg border border-white/5 bg-black/20 px-3 py-1.5 text-xs text-ink-300 transition hover:border-crimson-500/20 hover:bg-white/[0.03]"
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <BentoCard span="col-span-12" title="Filters">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <FilterInput
            label="Change % Min"
            value={filters.change_pct_min}
            onChange={set("change_pct_min")}
            placeholder="-5"
          />
          <FilterInput
            label="Change % Max"
            value={filters.change_pct_max}
            onChange={set("change_pct_max")}
            placeholder="10"
          />
          <FilterInput
            label="RSI Min"
            value={filters.rsi_min}
            onChange={set("rsi_min")}
            placeholder="0"
          />
          <FilterInput
            label="RSI Max"
            value={filters.rsi_max}
            onChange={set("rsi_max")}
            placeholder="100"
          />
          <FilterInput
            label="Vol Ratio Min"
            value={filters.volume_ratio_min}
            onChange={set("volume_ratio_min")}
            placeholder="1.5"
          />
          <FilterInput
            label="P/E Min"
            value={filters.pe_min}
            onChange={set("pe_min")}
            placeholder="0"
          />
          <FilterInput
            label="P/E Max"
            value={filters.pe_max}
            onChange={set("pe_max")}
            placeholder="50"
          />
          <FilterInput
            label="Mkt Cap Min ($B)"
            value={filters.market_cap_min}
            onChange={set("market_cap_min")}
            placeholder="10"
          />
          <FilterInput
            label="Mkt Cap Max ($B)"
            value={filters.market_cap_max}
            onChange={set("market_cap_max")}
            placeholder="3000"
          />
          <div>
            <label className="block text-[10px] uppercase tracking-wider text-ink-500 mb-1">
              Sector
            </label>
            <select
              aria-label="Sector"
              value={filters.sector}
              onChange={(e) => set("sector")(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-black/20 px-2.5 py-1.5 text-xs outline-none focus:border-crimson-500/40"
            >
              {SECTORS.map((s) => (
                <option key={s} value={s}>
                  {s || "Any"}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            onClick={run}
            disabled={activeFilters !== null && isFetching}
            className="flex items-center gap-1 rounded-lg bg-crimson-600 px-4 py-2 text-sm font-medium text-white hover:bg-crimson-500 transition disabled:opacity-50"
          >
            {activeFilters !== null && isFetching ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Play size={14} />
            )}
            Screen
          </button>
          <button
            onClick={() => {
              setFilters(EMPTY);
              setActiveFilters(null);
            }}
            className="flex items-center gap-1 rounded-lg border border-white/10 px-3 py-2 text-sm text-ink-300 hover:bg-white/5 transition"
          >
            <RotateCcw size={14} /> Reset
          </button>
        </div>
      </BentoCard>

      {/* Results */}
      {activeFilters !== null && isError && (
        <BentoCard span="col-span-12" title="Results">
          <div className="py-8 text-center text-sm text-ink-400">
            <p>The screener could not be reached, so there is no answer yet.</p>
            <button
              onClick={() => refetch()}
              className="mt-3 rounded-lg border border-white/10 px-3 py-1.5 text-ink-300 transition hover:bg-white/5"
            >
              Try again
            </button>
          </div>
        </BentoCard>
      )}

      {waiting && (
        <BentoCard span="col-span-12" title="Results">
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-ink-400">
            <Loader2 size={14} className="animate-spin" />
            {data && !data.ready
              ? "Collecting prices for every stock. This takes a few minutes the first time."
              : "Screening"}
          </p>
        </BentoCard>
      )}

      {activeFilters !== null && !isError && data?.ready && (
        <BentoCard span="col-span-12" title={`Results (${results.length} of ${data.total} stocks)`}>
          <p className="mb-2 text-xs text-ink-500">
            Prices from{" "}
            {new Date(data.as_of!).toLocaleString([], {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })}
            {data.refreshing && ", newer ones are loading"}. A date under the change means that
            day&apos;s close, not a live price.
            {missing.length > 0 && unknown.length === 0 && (
              <>
                {" "}
                Left out for lack of data:{" "}
                {missing.map(([k, n]) => `${n} without ${METRIC_NAMES[k] ?? k}`).join(", ")}.
              </>
            )}
          </p>
          {results.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-500">
              {unknown.length > 0
                ? `No ${unknown.join(" or ")} data has been collected yet. It is updated once a day.`
                : "No stocks match your filters. Try loosening the criteria."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] sm:min-w-[640px] text-xs">
                <thead>
                  <tr className="border-b border-white/5 text-ink-500">
                    <th className="py-2 text-left font-medium">Symbol</th>
                    <th className="hidden py-2 text-left font-medium sm:table-cell">Name</th>
                    <th className="hidden py-2 text-left font-medium sm:table-cell">Sector</th>
                    <th className="py-2 text-right font-medium">Price</th>
                    <th className="py-2 text-right font-medium">Change %</th>
                    <th className="py-2 text-right font-medium">Vol Ratio</th>
                    <th className="py-2 text-right font-medium">RSI</th>
                    <th className="py-2 text-right font-medium">P/E</th>
                    <th className="py-2 text-right font-medium">Mkt Cap</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr
                      key={r.symbol}
                      className="border-b border-white/[0.03] hover:bg-white/[0.02] transition"
                    >
                      <td className="py-2 pr-3">
                        <Link
                          href={`/stock/${encodeURIComponent(r.symbol)}`}
                          className="font-mono font-medium text-ink-100 hover:text-crimson-300 transition"
                        >
                          {r.symbol}
                        </Link>
                      </td>
                      <td className="hidden max-w-[200px] truncate py-2 pr-3 text-ink-300 sm:table-cell">
                        {r.name ?? "—"}
                      </td>
                      <td className="hidden whitespace-nowrap py-2 text-ink-400 sm:table-cell">
                        {r.sector ?? "—"}
                      </td>
                      <td className="py-2 text-right font-mono text-ink-100">
                        {money(r.price, r.currency)}
                      </td>
                      <td className={cn("py-2 text-right font-mono", changeColor(r.change_pct))}>
                        {pct(r.change_pct)}
                        {r.close_date && (
                          <span className="block font-sans text-[10px] text-ink-500">
                            on{" "}
                            {new Date(`${r.close_date}T00:00`).toLocaleDateString([], {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        )}
                      </td>
                      <td
                        className={cn(
                          "py-2 text-right font-mono",
                          (r.volume_ratio ?? 0) > 1.5 ? "text-crimson-400" : "text-ink-300",
                        )}
                      >
                        {r.volume_ratio != null ? `${r.volume_ratio}x` : "—"}
                      </td>
                      <td
                        className={cn(
                          "py-2 text-right font-mono",
                          r.rsi == null
                            ? "text-ink-300"
                            : r.rsi < 30
                              ? "text-emerald-400"
                              : r.rsi > 70
                                ? "text-crimson-400"
                                : "text-ink-300",
                        )}
                      >
                        {r.rsi?.toFixed(1) ?? "—"}
                      </td>
                      <td className="py-2 text-right font-mono text-ink-300">
                        {r.pe?.toFixed(1) ?? "—"}
                      </td>
                      <td className="py-2 text-right font-mono text-ink-300">
                        {cap(r.market_cap)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </BentoCard>
      )}

      {activeFilters === null && (
        <div className="flex h-40 items-center justify-center rounded-2xl border border-dashed border-white/10">
          <p className="text-sm text-ink-500">
            Set filters above and click <span className="text-crimson-400">Screen</span>, or pick a
            preset
          </p>
        </div>
      )}
    </div>
  );
}
