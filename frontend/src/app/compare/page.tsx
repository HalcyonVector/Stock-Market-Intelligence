"use client";
import { useState } from "react";
import { useUrlSymbols } from "@/lib/urlState";
import { ShareButton } from "@/components/ui/ShareButton";
import { useQueries } from "@tanstack/react-query";
import { Plus, X, Loader2 } from "lucide-react";
import {
  Line,
  LineChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { rebaseTo100 } from "@/lib/rebase";
import { CompareRisk } from "@/components/compare/CompareRisk";
import { amount, bigAmount, cn, pct, changeColor, shortDay } from "@/lib/utils";
import { PageHeader } from "@/components/ui/PageHeader";
import { NextSteps } from "@/components/ui/NextSteps";

const COLORS = ["#ff4d6a", "#6ee7b7", "#fbbf24", "#b794f6", "#60a5fa", "#b794f6"];

function fmt(v: any, type: "pct" | "ratio" = "ratio"): string {
  if (v === null || v === undefined) return "—";
  if (type === "pct") return `${(Number(v) * 100).toFixed(1)}%`;
  return Number(v).toFixed(2);
}

/** One table cell. Compared companies can trade and report in different currencies. */
function metricCell(key: string, type: "pct" | "ratio" | "money", fund: any): string {
  if (key === "recommendation") return fund?.recommendation || "—";
  if (key === "market_cap") return bigAmount(fund?.market_cap, fund?.market_cap_currency);
  if (key === "revenue") return bigAmount(fund?.revenue, fund?.financial_currency);
  if (key === "eps_trailing") return amount(fund?.eps_trailing, fund?.eps_currency);
  return type === "money" ? "—" : fmt(fund?.[key], type);
}

export default function ComparePage() {
  const [symbols, setSymbols] = useUrlSymbols(["AAPL", "MSFT", "GOOGL"], "s", 6);
  const [input, setInput] = useState("");

  const addSymbol = (s: string) => {
    const sym = s.trim().toUpperCase();
    // Functional update: "AAPL, MSFT" adds both (the old closure only kept the last).
    if (sym) setSymbols((prev) => (prev.includes(sym) || prev.length >= 6 ? prev : [...prev, sym]));
  };

  // Fetch fundamentals + candles for all symbols
  const fundQueries = useQueries({
    queries: symbols.map((s) => ({
      queryKey: ["fundamentals", s],
      queryFn: () => api.fundamentals(s),
      staleTime: 10 * 60 * 1000,
    })),
  });

  const candleQueries = useQueries({
    queries: symbols.map((s) => ({
      queryKey: ["candles-compare", s],
      queryFn: () => api.candles(s, "1d", 180),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const techQueries = useQueries({
    queries: symbols.map((s) => ({
      queryKey: ["technicals", s],
      queryFn: () => api.technicals(s),
      staleTime: 5 * 60 * 1000,
    })),
  });

  const allLoaded =
    fundQueries.every((q) => !q.isLoading) && candleQueries.every((q) => !q.isLoading);

  const priceData = allLoaded
    ? rebaseTo100(symbols.map((symbol, i) => ({ symbol, candles: candleQueries[i].data ?? [] })))
    : [];

  // Fundamentals comparison rows
  const METRICS = [
    { key: "market_cap", label: "Market Cap", fmt: "money" as const },
    { key: "pe_trailing", label: "P/E (TTM)", fmt: "ratio" as const },
    { key: "pe_forward", label: "P/E (Fwd)", fmt: "ratio" as const },
    { key: "peg_ratio", label: "PEG", fmt: "ratio" as const },
    { key: "price_to_book", label: "P/B", fmt: "ratio" as const },
    { key: "revenue", label: "Revenue", fmt: "money" as const },
    { key: "revenue_growth", label: "Rev Growth", fmt: "pct" as const },
    { key: "gross_margins", label: "Gross Margin", fmt: "pct" as const },
    { key: "profit_margins", label: "Profit Margin", fmt: "pct" as const },
    { key: "debt_to_equity", label: "D/E Ratio", fmt: "ratio" as const },
    { key: "dividend_yield", label: "Div Yield", fmt: "pct" as const },
    { key: "beta", label: "Beta", fmt: "ratio" as const },
    { key: "eps_trailing", label: "EPS (TTM)", fmt: "money" as const },
    { key: "recommendation", label: "Analyst", fmt: "ratio" as const },
  ];

  const tooltipStyle = {
    background: "rgba(10,5,6,0.95)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 12,
    fontSize: 11,
  };

  return (
    <div className="page">
      <PageHeader about="Up to six stocks on one chart, with their risk, signals and fundamentals">
        <NextSteps symbols={symbols} steps={["portfolio", "test"]} />
        {symbols.length >= 2 && <ShareButton />}
      </PageHeader>

      {/* Symbol selector */}
      <BentoCard span="col-span-12" title="Stocks">
        <div className="flex gap-2">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && input.trim()) {
                input.split(",").forEach((s) => addSymbol(s));
                setInput("");
              }
            }}
            placeholder="Add ticker (max 6)"
            className="field flex-1 px-3 py-2 text-sm"
          />
          <button
            onClick={() => {
              input.split(",").forEach((s) => addSymbol(s));
              setInput("");
            }}
            disabled={symbols.length >= 6}
            aria-label="Add"
            className="btn"
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {symbols.map((s, i) => (
            <span
              key={s}
              className="group flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1 text-xs font-mono"
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: COLORS[i] }} />
              {s}
              <button
                onClick={() => setSymbols(symbols.filter((x) => x !== s))}
                className="text-ink-500 hover:text-clay-400"
              >
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      </BentoCard>

      {!allLoaded && symbols.length > 0 && (
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="animate-spin text-clay-400" />
        </div>
      )}

      {allLoaded && symbols.length >= 2 && (
        <>
          {/* Normalized price chart */}
          <BentoCard span="col-span-12" title="Past six months, all starting at 100">
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={priceData}>
                <CartesianGrid stroke="rgba(255,255,255,0.03)" vertical={false} />
                <XAxis
                  dataKey="t"
                  tick={{ fill: "#b3a1a6", fontSize: 12 }}
                  tickFormatter={shortDay}
                  minTickGap={48}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tick={{ fill: "#b3a1a6", fontSize: 12 }}
                  tickFormatter={(v: number) => v.toFixed(0)}
                  width={40}
                />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelFormatter={shortDay}
                  formatter={(v: number) => v.toFixed(1)}
                />
                <Legend />
                {symbols.map((s, i) => (
                  <Line
                    key={s}
                    dataKey={s}
                    stroke={COLORS[i]}
                    strokeWidth={2}
                    dot={false}
                    connectNulls
                    isAnimationActive={false}
                  />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </BentoCard>

          {/* Correlation and the market's worst week */}
          <div className="bento">
            <CompareRisk symbols={symbols} candles={candleQueries.map((q) => q.data as any)} />
          </div>

          {/* Technical signals comparison */}
          <BentoCard span="col-span-12" title="Technical Signals">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/5 text-ink-500">
                    <th className="py-2 text-left font-medium">Metric</th>
                    {symbols.map((s, i) => (
                      <th key={s} className="py-2 text-right font-medium">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: COLORS[i] }}
                          />
                          {s}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {["RSI", "MACD Signal", "Stochastic %K", "Trend"].map((metric) => (
                    <tr key={metric} className="border-b border-white/[0.03]">
                      <td className="py-2 text-ink-500">{metric}</td>
                      {techQueries.map((q, i) => {
                        const signals = q.data?.signals ?? {};
                        let val = "—";
                        let signal = "";
                        if (metric === "RSI") {
                          val = signals.rsi?.value?.toFixed(0) ?? "—";
                          signal = signals.rsi?.signal ?? "";
                        }
                        if (metric === "MACD Signal") {
                          val = signals.macd?.value?.toFixed(2) ?? "—";
                          signal = signals.macd?.signal ?? "";
                        }
                        if (metric === "Stochastic %K") {
                          val = signals.stochastic?.k?.toFixed(0) ?? "—";
                          signal = signals.stochastic?.signal ?? "";
                        }
                        if (metric === "Trend") {
                          val = signals.trend?.above_sma20 ? "Above" : "Below";
                          signal = signals.trend?.signal ?? "";
                        }
                        return (
                          <td
                            key={i}
                            className={cn(
                              "py-2 text-right font-mono",
                              signal === "bullish" || signal === "neutral"
                                ? "text-emerald-400"
                                : signal === "oversold"
                                  ? "text-amber-400"
                                  : signal === "bearish" || signal === "overbought"
                                    ? "text-crimson-400"
                                    : "text-ink-300",
                            )}
                          >
                            {val}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BentoCard>

          {/* Fundamentals table */}
          <BentoCard span="col-span-12" title="Fundamentals Comparison">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-white/5 text-ink-500">
                    <th className="py-2 text-left font-medium">Metric</th>
                    {symbols.map((s, i) => (
                      <th key={s} className="py-2 text-right font-medium">
                        <span className="inline-flex items-center gap-1">
                          <span
                            className="h-1.5 w-1.5 rounded-full"
                            style={{ backgroundColor: COLORS[i] }}
                          />
                          {s}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {METRICS.map((m) => (
                    <tr key={m.key} className="border-b border-white/[0.03]">
                      <td className="py-2 text-ink-500">{m.label}</td>
                      {fundQueries.map((q, i) => {
                        const display = metricCell(m.key, m.fmt, q.data);
                        return (
                          <td key={i} className="py-2 text-right font-mono text-ink-100">
                            {display}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BentoCard>
        </>
      )}
    </div>
  );
}
