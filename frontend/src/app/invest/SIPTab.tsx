"use client";

/** The monthly investing calculator. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import {
  ResponsiveContainer,
  AreaChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Area,
} from "recharts";
import { SliderInput, SummaryRow } from "./CalculatorParts";
import { groupDigits } from "@/lib/utils";
import { fmt } from "./invest-format";

/* ─── SIP Calculator Tab ──────────────────────────────────────────── */
export function SIPTab({ cur }: { cur: string }) {
  const [monthly, setMonthly] = useState(1000);
  const [rate, setRate] = useState(7);
  const [years, setYears] = useState(10);
  const [stepUp, setStepUp] = useState(0);

  const { data, isFetching } = useQuery({
    queryKey: ["sip", monthly, rate, years, stepUp],
    queryFn: () => api.sipCalc(monthly, rate, years, stepUp),
    staleTime: Infinity,
  });

  const presets = [
    { label: "Student", amount: 1000, rate: 7, years: 10, stepUp: 10 },
    { label: "Starter", amount: 5000, rate: 8, years: 15, stepUp: 10 },
    { label: "Serious", amount: 10000, rate: 10, years: 20, stepUp: 15 },
    { label: "Aggressive", amount: 25000, rate: 12, years: 25, stepUp: 10 },
  ];

  return (
    <div className="space-y-4">
      {/* Presets */}
      <div className="flex flex-wrap gap-2">
        {presets.map((p) => (
          <button
            key={p.label}
            onClick={() => {
              setMonthly(p.amount);
              setRate(p.rate);
              setYears(p.years);
              setStepUp(p.stepUp);
            }}
            className="rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-ink-300 transition hover:bg-white/10"
          >
            {p.label} ({cur}
            {p.amount}/mo)
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Controls */}
        <BentoCard title="SIP Parameters" className="lg:col-span-1">
          <div className="space-y-4">
            <SliderInput
              label="Monthly SIP"
              value={monthly}
              min={100}
              max={100000}
              step={100}
              onChange={setMonthly}
              format={(v) => `${cur}${groupDigits(v, cur)}`}
            />
            <SliderInput
              label="Expected Return"
              value={rate}
              min={4}
              max={18}
              step={0.5}
              onChange={setRate}
              format={(v) => `${v}%`}
            />
            <SliderInput
              label="Duration"
              value={years}
              min={1}
              max={40}
              step={1}
              onChange={setYears}
              format={(v) => `${v} years`}
            />
            <SliderInput
              label="Annual Step-up"
              value={stepUp}
              min={0}
              max={25}
              step={1}
              onChange={setStepUp}
              format={(v) => `${v}%`}
            />
          </div>

          {data && (
            <div className="mt-4 space-y-2 border-t border-white/5 pt-4">
              <SummaryRow label="Total Invested" value={fmt(data.total_invested, cur)} />
              <SummaryRow label="Final Value" value={fmt(data.final_value, cur)} highlight />
              <SummaryRow label="Total Gains" value={fmt(data.total_gains, cur)} />
              <SummaryRow label="Returns" value={`${data.gains_pct}%`} />
            </div>
          )}
        </BentoCard>

        {/* Chart */}
        <BentoCard title="Growth Over Time" className="lg:col-span-2">
          {data?.yearly_data && (
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={data.yearly_data} margin={{ top: 5, right: 5, left: 5, bottom: 5 }}>
                <defs>
                  <linearGradient id="investGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7fdc9b" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#7fdc9b" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gainGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8fc6d6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#8fc6d6" stopOpacity={0} />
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
                  fill="url(#gainGrad)"
                  name="Invested"
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke="#7fdc9b"
                  fill="url(#investGrad)"
                  name="Value"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}

          {/* Pie split */}
          {data && (
            <div className="mt-2 flex items-center justify-center gap-8">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-tide-500" />
                <span className="text-xs text-ink-400">
                  Invested: {fmt(data.total_invested, cur)}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-emerald-500" />
                <span className="text-xs text-ink-400">Gains: {fmt(data.total_gains, cur)}</span>
              </div>
            </div>
          )}
        </BentoCard>
      </div>

      {/* What ₹1000/month becomes */}
      <BentoCard title={`What ${cur}1,000/month becomes`}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { years: 5, rate: 7, label: "PPF/FD (5y)" },
            { years: 10, rate: 7, label: "PPF/FD (10y)" },
            { years: 15, rate: 10, label: "Index Fund (15y)" },
            { years: 20, rate: 12, label: "ELSS (20y)" },
          ].map((s) => {
            const r = computeSIP(1000, s.rate, s.years);
            return (
              <div key={s.label} className="rounded-xl bg-white/5 p-3 text-center">
                <p className="text-[11px] text-ink-500">{s.label}</p>
                <p className="mt-1 text-lg font-bold text-emerald-400">{fmt(r.value, cur)}</p>
                <p className="text-[11px] text-ink-500">invested {fmt(r.invested, cur)}</p>
                <p className="text-xs text-emerald-400/70">+{r.gainsPct}% gains</p>
              </div>
            );
          })}
        </div>
      </BentoCard>
    </div>
  );
}

function computeSIP(monthly: number, rate: number, years: number) {
  const mr = rate / 100 / 12;
  const months = years * 12;
  const invested = monthly * months;
  const value = monthly * ((Math.pow(1 + mr, months) - 1) / mr) * (1 + mr);
  return {
    invested: Math.round(invested),
    value: Math.round(value),
    gainsPct: Math.round(((value - invested) / invested) * 100),
  };
}
