"use client";

/** Split an amount across instruments. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Area,
} from "recharts";
import { X, Lock, Plus, CheckCircle2, PieChart as PieIcon } from "lucide-react";
import { cn, groupDigits } from "@/lib/utils";
import { MiniCard, SliderInput } from "./CalculatorParts";
import {
  LIQUIDITY_COLORS,
  LIQUIDITY_LABELS,
  RISK_BG,
  RISK_COLORS,
  RISK_LABELS,
  fmt,
} from "./invest-format";

/* ─── Allocation Builder Tab ──────────────────────────────────────── */
export function AllocationTab({ country, cur }: { country: string; cur: string }) {
  const { data: instData } = useQuery({
    queryKey: ["instruments", country],
    queryFn: () => api.instruments(country),
  });

  const instruments = instData?.instruments ?? [];
  const [totalMonthly, setTotalMonthly] = useState(1000);
  const [lumpSum, setLumpSum] = useState(0);
  const [years, setYears] = useState(10);
  const [allocs, setAllocs] = useState<Array<{ instrument_id: string; pct: number }>>([
    { instrument_id: "ppf", pct: 40 },
    { instrument_id: "rd", pct: 30 },
    { instrument_id: "liquid_fund", pct: 30 },
  ]);

  const totalPct = allocs.reduce((s, a) => s + a.pct, 0);

  const { data: result, isFetching } = useQuery({
    queryKey: ["allocate", totalMonthly, lumpSum, years, allocs, country],
    queryFn: () => api.investAllocate(totalMonthly, allocs, years, country, lumpSum),
    enabled: totalPct === 100 && allocs.length > 0,
    staleTime: Infinity,
  });

  const addInstrument = () => {
    const used = new Set(allocs.map((a) => a.instrument_id));
    const next = instruments.find((i: any) => !used.has(i.id));
    if (next) setAllocs([...allocs, { instrument_id: next.id, pct: 0 }]);
  };

  const removeInstrument = (idx: number) => {
    setAllocs(allocs.filter((_, i) => i !== idx));
  };

  const updatePct = (idx: number, pct: number) => {
    setAllocs(allocs.map((a, i) => (i === idx ? { ...a, pct } : a)));
  };

  const updateInstrument = (idx: number, id: string) => {
    setAllocs(allocs.map((a, i) => (i === idx ? { ...a, instrument_id: id } : a)));
  };

  const PRESETS = [
    {
      label: "100% Safe",
      allocs: [
        { instrument_id: "ppf", pct: 50 },
        { instrument_id: "rd", pct: 30 },
        { instrument_id: "nsc", pct: 20 },
      ],
    },
    {
      label: "90-10 Split",
      allocs: [
        { instrument_id: "fd", pct: 50 },
        { instrument_id: "ppf", pct: 40 },
        { instrument_id: "liquid_fund", pct: 10 },
      ],
    },
    {
      label: "70-30 Growth",
      allocs: [
        { instrument_id: "ppf", pct: 30 },
        { instrument_id: "nsc", pct: 20 },
        { instrument_id: "kvp", pct: 20 },
        { instrument_id: "debt_fund", pct: 15 },
        { instrument_id: "index_fund", pct: 15 },
      ],
    },
    {
      label: "Tax Saver",
      allocs: [
        { instrument_id: "ppf", pct: 40 },
        { instrument_id: "elss", pct: 30 },
        { instrument_id: "nsc", pct: 30 },
      ],
    },
  ];

  const PIE_COLORS = [
    "#7fdc9b",
    "#8fc6d6",
    "#ffb648",
    "#ff7a59",
    "#d9a0c4",
    "#d9a0c4",
    "#8fc6d6",
    "#ff9a4a",
  ];

  return (
    <div className="space-y-4">
      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            onClick={() => setAllocs(p.allocs)}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-ink-300 transition hover:bg-white/10"
          >
            {p.label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        {/* Left: allocation inputs */}
        <div className="lg:col-span-2 space-y-4">
          <BentoCard title="Budget & Duration">
            <div className="space-y-3">
              <SliderInput
                label="One-Time Lump Sum"
                value={lumpSum}
                min={0}
                max={1000000}
                step={1000}
                onChange={setLumpSum}
                format={(v) => (v === 0 ? "None" : `${cur}${groupDigits(v, cur)}`)}
              />
              <SliderInput
                label="Total Monthly"
                value={totalMonthly}
                min={0}
                max={100000}
                step={100}
                onChange={setTotalMonthly}
                format={(v) => (v === 0 ? "None" : `${cur}${groupDigits(v, cur)}`)}
              />
              <SliderInput
                label="Duration"
                value={years}
                min={1}
                max={30}
                step={1}
                onChange={setYears}
                format={(v) => `${v} years`}
              />
              {lumpSum > 0 && totalMonthly > 0 && (
                <p className="text-[11px] text-ink-500">
                  {cur}
                  {groupDigits(lumpSum, cur)} invested upfront + {cur}
                  {groupDigits(totalMonthly, cur)}/mo, both split by the weights below.
                </p>
              )}
            </div>
          </BentoCard>

          <BentoCard title="Split Your Investment">
            <div className="space-y-3">
              {allocs.map((alloc, idx) => {
                const inst = instruments.find((i: any) => i.id === alloc.instrument_id);
                return (
                  <div key={idx} className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <div className="flex items-center gap-2 mb-2">
                      <select
                        value={alloc.instrument_id}
                        onChange={(e) => updateInstrument(idx, e.target.value)}
                        className="flex-1 rounded-lg bg-black/30 border border-white/10 px-2 py-1.5 text-xs text-ink-200 outline-none"
                      >
                        {instruments.map((i: any) => (
                          <option key={i.id} value={i.id}>
                            {i.name} ({i.current_rate}%)
                          </option>
                        ))}
                      </select>
                      <button
                        onClick={() => removeInstrument(idx)}
                        className="text-ink-500 hover:text-red-400 transition"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={alloc.pct}
                        onChange={(e) => updatePct(idx, Number(e.target.value))}
                        className="flex-1 accent-emerald-500 h-1.5 rounded-full appearance-none bg-white/10 cursor-pointer
                          [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:h-3.5 [&::-webkit-slider-thumb]:w-3.5
                          [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-emerald-400"
                      />
                      <span className="w-14 text-right text-sm font-semibold text-emerald-400">
                        {alloc.pct}%
                      </span>
                    </div>
                    <div className="mt-1 flex items-center justify-between text-[11px] text-ink-500">
                      <span>
                        {cur}
                        {Math.round((totalMonthly * alloc.pct) / 100)}/mo
                      </span>
                      {inst && (
                        <span className={RISK_COLORS[inst.risk]}>
                          {inst.risk === "zero" && (
                            <Lock size={9} className="mr-0.5 inline -mt-px" aria-hidden />
                          )}
                          {RISK_LABELS[inst.risk]} • {inst.current_rate}%
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}

              <button
                onClick={addInstrument}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/10 bg-white/5 px-3 py-2 text-xs text-ink-400 transition hover:bg-white/10 hover:text-ink-200"
              >
                <Plus size={14} /> Add Instrument
              </button>

              {/* Total indicator */}
              <div
                className={cn(
                  "flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium border",
                  totalPct === 100
                    ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-300"
                    : "bg-red-500/10 border-red-500/20 text-red-300",
                )}
              >
                <span>Total Allocation</span>
                <span className="flex items-center gap-1">
                  {totalPct}%{" "}
                  {totalPct === 100 ? (
                    <CheckCircle2 size={13} aria-label="complete" />
                  ) : (
                    `(need ${100 - totalPct}% more)`
                  )}
                </span>
              </div>
            </div>
          </BentoCard>
        </div>

        {/* Right: results */}
        <div className="lg:col-span-3 space-y-4">
          {result ? (
            <>
              {/* Summary cards */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <MiniCard
                  label="Final Value"
                  value={fmt(result.total_value, cur)}
                  accent="emerald"
                />
                <MiniCard
                  label="Total Invested"
                  value={fmt(result.total_invested, cur)}
                  accent="blue"
                />
                <MiniCard label="Total Gains" value={fmt(result.total_gains, cur)} accent="green" />
                <MiniCard label="Blended Rate" value={`${result.weighted_rate}%`} accent="amber" />
              </div>

              {/* Risk + guarantee + liquidity strip */}
              <div className="flex gap-3">
                <div
                  className={cn(
                    "flex-1 rounded-xl border p-3 text-center",
                    RISK_BG[result.max_risk],
                  )}
                >
                  <p className="text-[11px] text-ink-500">Portfolio Risk</p>
                  <p className={cn("text-sm font-semibold", RISK_COLORS[result.max_risk])}>
                    {RISK_LABELS[result.max_risk]}
                  </p>
                </div>
                <div className="flex-1 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-3 text-center">
                  <p className="text-[11px] text-ink-500">Guaranteed Portion</p>
                  <p className="text-sm font-semibold text-emerald-400">{result.guaranteed_pct}%</p>
                </div>
                <div className="flex-1 rounded-xl border border-tide-500/20 bg-tide-500/5 p-3 text-center">
                  <p className="text-[11px] text-ink-500">Accessible Anytime</p>
                  <p className="text-sm font-semibold text-tide-400">
                    {result.liquidity?.liquid_now_pct ?? 0}%
                  </p>
                </div>
              </div>

              {/* Withdrawal / lock-in */}
              <BentoCard title="When Can You Withdraw?">
                <div className="space-y-1.5">
                  {result.instruments.map((inst: any, idx: number) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2 rounded-lg bg-white/5 px-2.5 py-1.5"
                    >
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }}
                      />
                      <span className="w-32 shrink-0 truncate text-xs text-ink-300">
                        {inst.name.split("(")[0].trim()}
                      </span>
                      <span className="flex-1 text-[11px] text-ink-400 truncate">
                        {inst.lock_in}
                      </span>
                      <span
                        className={cn(
                          "text-[11px] shrink-0",
                          LIQUIDITY_COLORS[inst.liquidity] ?? "text-ink-500",
                        )}
                      >
                        {LIQUIDITY_LABELS[inst.liquidity] ?? inst.liquidity}
                      </span>
                    </div>
                  ))}
                  {result.liquidity?.longest_lock_in_instrument && (
                    <p className="mt-2 rounded-lg bg-amber-500/5 border border-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-400/90">
                      ⏳ Longest lock-in:{" "}
                      <span className="font-medium">{result.liquidity.longest_lock_in}</span> (
                      {result.liquidity.longest_lock_in_instrument.split("(")[0].trim()}). Plan
                      around this before committing money you may need sooner.
                    </p>
                  )}
                  {result.rates_as_of && (
                    <p className="text-[11px] text-ink-600">
                      Rates as of {result.rates_as_of}. Govt small-savings rates are official;
                      market-linked rates are estimates.
                    </p>
                  )}
                </div>
              </BentoCard>

              {/* Pie chart + breakdown */}
              <BentoCard title="Your Split">
                <div className="grid gap-4 md:grid-cols-2">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={result.instruments.map((i: any, idx: number) => ({
                          name: i.name.split("(")[0].trim(),
                          value: i.pct,
                          fill: PIE_COLORS[idx % PIE_COLORS.length],
                        }))}
                        dataKey="value"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={80}
                        stroke="rgba(0,0,0,0.3)"
                        strokeWidth={2}
                      >
                        {result.instruments.map((_: any, idx: number) => (
                          <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: "#2c170f",
                          border: "1px solid rgba(255,255,255,0.1)",
                          borderRadius: 12,
                        }}
                        formatter={(v: number) => [`${v}%`, "Allocation"]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-1.5">
                    {result.instruments.map((inst: any, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-center gap-2 rounded-lg bg-white/5 px-2 py-1.5"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ background: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        <span className="flex-1 text-xs text-ink-300 truncate">
                          {inst.name.split("(")[0].trim()}
                        </span>
                        <span className="text-xs text-ink-400">{inst.pct}%</span>
                        <span className="text-xs font-medium text-emerald-400">
                          {fmt(inst.final_value, cur)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </BentoCard>

              {/* Growth chart */}
              <BentoCard title="Combined Growth">
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart
                    data={result.yearly_data}
                    margin={{ top: 5, right: 5, left: 5, bottom: 5 }}
                  >
                    <defs>
                      <linearGradient id="allocInvestGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#8fc6d6" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#8fc6d6" stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="allocValGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#7fdc9b" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="#7fdc9b" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis
                      dataKey="year"
                      tick={{ fill: "#a98468", fontSize: 11 }}
                      tickFormatter={(v) => `Y${v}`}
                    />
                    <YAxis
                      tick={{ fill: "#a98468", fontSize: 11 }}
                      tickFormatter={(v: number) => fmt(v, cur)}
                      width={80}
                    />
                    <Tooltip
                      contentStyle={{
                        background: "#2c170f",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: 12,
                      }}
                      formatter={(v: number) => [fmt(v, cur), ""]}
                      labelFormatter={(v) => `Year ${v}`}
                    />
                    <Area
                      type="monotone"
                      dataKey="invested"
                      stroke="#8fc6d6"
                      fill="url(#allocInvestGrad)"
                      name="Invested"
                    />
                    <Area
                      type="monotone"
                      dataKey="value"
                      stroke="#7fdc9b"
                      fill="url(#allocValGrad)"
                      name="Value"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </BentoCard>
            </>
          ) : (
            <div className="flex h-64 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
              <div className="text-center">
                <PieIcon size={32} className="mx-auto text-ink-500" />
                <p className="mt-2 text-sm text-ink-400">
                  {totalPct !== 100
                    ? `Adjust allocations to total 100% (currently ${totalPct}%)`
                    : "Loading projections..."}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
