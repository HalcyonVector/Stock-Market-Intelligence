"use client";
import { useState, useMemo } from "react";
import { useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from "recharts";
import { motion } from "framer-motion";
import {
  Scale,
  ArrowUpCircle,
  ArrowDownCircle,
  MinusCircle,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Repeat,
} from "lucide-react";
import { amount, cn, currencySymbol, groupDigits } from "@/lib/utils";
import { StockNumbers } from "./StockNumbers";
import { SummaryCard } from "./SummaryCard";

interface Props {
  symbols: string[];
  currency: "INR" | "USD"; // what the cash and the totals are in
  owned: Record<string, number> | null; // shares from an imported broker file
}

export function Rebalancer({ symbols, currency, owned }: Props) {
  const [cash, setCash] = useState(owned ? 0 : 100000);
  const [shares, setShares] = useState<Record<string, number>>(owned ?? {});
  const [strategy, setStrategy] = useState<"equal" | "custom">("equal");
  const [customWeights, setCustomWeights] = useState<Record<string, number>>({});

  const targetWeights = useMemo(() => {
    if (strategy === "equal") {
      const w = Math.round(10000 / symbols.length) / 100;
      return Object.fromEntries(
        symbols.map((s, i) => [
          s,
          i === symbols.length - 1 ? Math.round((100 - w * (symbols.length - 1)) * 100) / 100 : w,
        ]),
      );
    }
    return customWeights;
  }, [strategy, symbols, customWeights]);

  const totalCustom = useMemo(
    () => Object.values(customWeights).reduce((s, v) => s + v, 0),
    [customWeights],
  );

  const mutation = useMutation({
    mutationFn: () => api.rebalance(symbols, targetWeights, shares, cash, currency),
  });

  const data = mutation.data;
  const whole = (value: number) =>
    `${currencySymbol(data.currency)}${groupDigits(value, data.currency, 0)}`;
  const problem = mutation.isError
    ? "Couldn't reach the server. Try again in a moment."
    : (data?.error as string | undefined);

  return (
    <BentoCard title="Portfolio Rebalancer" className="col-span-full">
      <div className="space-y-4">
        {/* Controls row */}
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="rebalance-cash" className="text-[10px] text-ink-500 uppercase">
              Cash to invest
            </label>
            <div className="mt-1 flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <span className="text-sm text-ink-500">{currencySymbol(currency)}</span>
              <input
                id="rebalance-cash"
                type="number"
                min={0}
                value={cash}
                onChange={(e) => setCash(Math.max(0, Number(e.target.value)))}
                className="w-28 bg-transparent text-sm text-ink-100 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-[10px] text-ink-500 uppercase">Strategy</label>
            <div className="mt-1 flex gap-1">
              {(["equal", "custom"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setStrategy(s);
                    if (s === "custom" && Object.keys(customWeights).length === 0) {
                      const w = Math.round(10000 / symbols.length) / 100;
                      setCustomWeights(Object.fromEntries(symbols.map((sym) => [sym, w])));
                    }
                  }}
                  className={cn(
                    "rounded-lg px-3 py-2 text-xs font-medium transition border capitalize",
                    strategy === s
                      ? "bg-crimson-500/15 border-crimson-500/20 text-crimson-300"
                      : "border-white/10 text-ink-400 hover:text-ink-200",
                  )}
                >
                  {s} Weight
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={() => mutation.mutate()}
            disabled={
              mutation.isPending || (strategy === "custom" && Math.abs(totalCustom - 100) > 1)
            }
            className="flex items-center gap-2 rounded-xl bg-crimson-500/15 px-5 py-2.5 text-sm font-medium text-crimson-300 transition hover:bg-crimson-500/25 disabled:opacity-40"
          >
            {mutation.isPending ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Scale size={14} />
            )}
            Analyze Drift
          </button>
        </div>

        <StockNumbers
          label="Shares you own"
          symbols={symbols}
          values={shares}
          onChange={setShares}
        />

        {strategy === "custom" && (
          <StockNumbers
            label="Target weights"
            symbols={symbols}
            values={customWeights}
            onChange={setCustomWeights}
            suffix="%"
          >
            <div
              className={cn(
                "rounded-lg border p-2 flex flex-col items-center justify-center",
                Math.abs(totalCustom - 100) < 1
                  ? "border-emerald-500/20 bg-emerald-500/5"
                  : "border-red-500/20 bg-red-500/5",
              )}
            >
              <span className="text-[10px] text-ink-500">Total</span>
              <span
                className={cn(
                  "text-sm font-semibold",
                  Math.abs(totalCustom - 100) < 1 ? "text-emerald-400" : "text-red-400",
                )}
              >
                {totalCustom.toFixed(1)}%
              </span>
            </div>
          </StockNumbers>
        )}

        <p className="text-[11px] text-ink-500">
          Leave the shares empty to see what to buy with the cash alone. Nothing you type is saved.
        </p>

        {problem && (
          <p role="alert" className="flex items-center gap-2 text-sm text-amber-300">
            <AlertTriangle size={14} className="shrink-0" /> {problem}
          </p>
        )}

        {/* Results */}
        {data && !data.error && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-4"
          >
            {/* Summary strip */}
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <SummaryCard
                label="Status"
                value={data.summary.needs_rebalance ? "Needs Rebalance" : "Balanced"}
                icon={data.summary.needs_rebalance ? AlertTriangle : CheckCircle2}
                color={data.summary.needs_rebalance ? "amber" : "emerald"}
              />
              <SummaryCard
                label="Max Drift"
                value={`${data.summary.max_drift_pct}%`}
                icon={Scale}
                color={data.summary.max_drift_pct > 5 ? "red" : "emerald"}
              />
              <SummaryCard
                label="Trades Needed"
                value={String(data.summary.num_trades)}
                icon={ArrowUpCircle}
                color="blue"
              />
              <SummaryCard
                label="Turnover"
                value={`${data.summary.turnover_pct.toFixed(1)}%`}
                icon={Repeat}
                color="purple"
              />
            </div>

            <p className="text-xs text-ink-500">
              Total {whole(data.portfolio_value)}, including cash.
              {data.usd_inr &&
                ` US and Indian prices are compared at ₹${data.usd_inr.toFixed(2)} per dollar.`}
            </p>

            {/* Drift chart */}
            <div className="grid gap-4 lg:grid-cols-2">
              <BentoCard title="Drift Analysis">
                <ResponsiveContainer width="100%" height={250}>
                  <BarChart data={data.assets} layout="vertical" margin={{ left: 60, right: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                    <XAxis
                      type="number"
                      tick={{ fill: "#6b7280", fontSize: 11 }}
                      tickFormatter={(v) => `${v}%`}
                    />
                    <YAxis
                      type="category"
                      dataKey="symbol"
                      tick={{ fill: "#9ca3af", fontSize: 11 }}
                      width={55}
                    />
                    <ReferenceLine x={0} stroke="rgba(255,255,255,0.2)" />
                    <Tooltip
                      contentStyle={{
                        background: "#1a1a2e",
                        border: "1px solid rgba(255,255,255,0.1)",
                        borderRadius: 12,
                      }}
                      formatter={(v: number) => [`${v.toFixed(2)}%`, "Drift"]}
                    />
                    <Bar dataKey="drift_pct" radius={[0, 4, 4, 0]}>
                      {data.assets.map((a: any, i: number) => (
                        <Cell
                          key={i}
                          fill={
                            a.drift_pct > 0 ? "#ef4444" : a.drift_pct < 0 ? "#10b981" : "#6b7280"
                          }
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </BentoCard>

              {/* Trade suggestions */}
              <BentoCard title="Suggested Trades">
                {data.trades.length === 0 ? (
                  <div className="flex h-full items-center justify-center">
                    <div className="text-center">
                      <CheckCircle2 size={28} className="mx-auto text-emerald-400" />
                      <p className="mt-2 text-sm text-ink-400">Portfolio is balanced</p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[220px] overflow-y-auto">
                    {data.trades.map((t: any, i: number) => (
                      <div
                        key={i}
                        className={cn(
                          "flex items-center gap-3 rounded-xl border p-3",
                          t.action === "BUY"
                            ? "border-emerald-500/20 bg-emerald-500/5"
                            : "border-red-500/20 bg-red-500/5",
                        )}
                      >
                        {t.action === "BUY" ? (
                          <ArrowUpCircle size={18} className="text-emerald-400" />
                        ) : (
                          <ArrowDownCircle size={18} className="text-red-400" />
                        )}
                        <div className="flex-1">
                          <span className="text-sm font-semibold text-ink-100">{t.symbol}</span>
                          <span
                            className={cn(
                              "ml-2 rounded px-1.5 py-0.5 text-[10px] font-semibold",
                              t.action === "BUY"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "bg-red-500/20 text-red-300",
                            )}
                          >
                            {t.action}
                          </span>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-medium text-ink-200">
                            {t.shares.toFixed(1)} shares
                          </p>
                          <p className="text-[10px] text-ink-500">{whole(t.value)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </BentoCard>
            </div>

            {/* Full asset table */}
            <BentoCard title="All Assets">
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-white/5 text-ink-500">
                      <th className="pb-2 text-left">Symbol</th>
                      <th className="pb-2 text-right">Price</th>
                      <th className="pb-2 text-right">Target %</th>
                      <th className="pb-2 text-right">Current %</th>
                      <th className="pb-2 text-right">Drift</th>
                      <th className="pb-2 text-right">Target value</th>
                      <th className="pb-2 text-right">Current value</th>
                      <th className="pb-2 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.assets.map((a: any) => (
                      <tr key={a.symbol} className="border-b border-white/5">
                        <td className="py-2 font-medium text-ink-200">{a.symbol}</td>
                        <td className="py-2 text-right text-ink-300">
                          {amount(a.price, a.currency)}
                        </td>
                        <td className="py-2 text-right text-ink-300">{a.target_weight}%</td>
                        <td className="py-2 text-right text-ink-300">{a.current_weight}%</td>
                        <td
                          className={cn(
                            "py-2 text-right font-medium",
                            a.drift_pct > 2
                              ? "text-red-400"
                              : a.drift_pct < -2
                                ? "text-emerald-400"
                                : "text-ink-400",
                          )}
                        >
                          {a.drift_pct > 0 ? "+" : ""}
                          {a.drift_pct}%
                        </td>
                        <td className="py-2 text-right text-ink-300">{whole(a.target_value)}</td>
                        <td className="py-2 text-right text-ink-300">{whole(a.current_value)}</td>
                        <td className="py-2 text-center">
                          <span
                            className={cn(
                              "rounded px-1.5 py-0.5 text-[10px] font-semibold",
                              a.action === "BUY"
                                ? "bg-emerald-500/20 text-emerald-300"
                                : a.action === "SELL"
                                  ? "bg-red-500/20 text-red-300"
                                  : "bg-white/10 text-ink-400",
                            )}
                          >
                            {a.action}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </BentoCard>
          </motion.div>
        )}
      </div>
    </BentoCard>
  );
}
