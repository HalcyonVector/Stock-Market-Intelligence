"use client";
import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Play, Loader2 } from "lucide-react";
import {
  Area,
  AreaChart,
  Line,
  LineChart,
  ComposedChart,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from "recharts";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn, groupDigits, shortDay } from "@/lib/utils";
import { Term } from "@/components/ui/Term";
import { WalkForward } from "@/components/backtest/WalkForward";
import { PageHeader } from "@/components/ui/PageHeader";
import { NextSteps } from "@/components/ui/NextSteps";
import Link from "next/link";

export default function BacktestPage() {
  const [symbol, setSymbol] = useState("AAPL");
  const [strategy, setStrategy] = useState("rsi_oversold");
  const [capital, setCapital] = useState("10000");
  const [lookback, setLookback] = useState("365");

  const { data: strategies } = useQuery({
    queryKey: ["backtestStrategies"],
    queryFn: () => api.backtestStrategies(),
  });

  const mutation = useMutation({
    mutationFn: (s: string) =>
      api.backtest(s.trim().toUpperCase(), strategy, undefined, Number(capital), Number(lookback)),
  });
  const { mutate } = mutation;
  const run = () => {
    mutate(symbol);
    const url = new URL(window.location.href);
    url.searchParams.set("symbol", symbol.trim().toUpperCase());
    window.history.replaceState(window.history.state, "", url.toString());
  };

  // Open on a finished test, of the stock in links like /backtest?symbol=MSFT.
  useEffect(() => {
    const linked = new URLSearchParams(window.location.search).get("symbol")?.toUpperCase();
    if (linked) setSymbol(linked);
    mutate(linked ?? "AAPL");
    // Runs once: later tests start from the button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The stock the figures below belong to, which the box may have moved on from.
  const tested = (mutation.variables ?? symbol).trim().toUpperCase();

  const result = mutation.data;
  const cur = result?.costs?.currency === "INR" ? "₹" : "$";
  const pct = (v: number) => `${v >= 0 ? "+" : ""}${v}%`;
  const tooltipStyle = {
    background: "rgba(10,5,6,0.95)",
    border: "1px solid rgba(255,255,255,0.1)",
    borderRadius: 12,
    fontSize: 11,
  };

  return (
    <div className="page">
      <PageHeader about="Run a trading rule on past prices, after trading costs and tax">
        {result && !result.error && (
          <>
            <Link href={`/stock/${encodeURIComponent(tested)}`} className="btn">
              Open {tested}
            </Link>
            <NextSteps symbols={[tested]} steps={["paper", "alert"]} />
          </>
        )}
      </PageHeader>

      {/* Config */}
      <BentoCard span="col-span-12" title="What to test">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <div>
            <label className="block text-xs text-ink-500 mb-1">Symbol</label>
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="field w-full px-2.5 py-1.5 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-ink-500 mb-1">Strategy</label>
            <select
              value={strategy}
              onChange={(e) => setStrategy(e.target.value)}
              className="field w-full px-2.5 py-1.5 text-xs"
            >
              {(strategies ?? []).map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-ink-500 mb-1">
              Initial Capital (stock currency)
            </label>
            <input
              type="number"
              value={capital}
              onChange={(e) => setCapital(e.target.value)}
              className="field w-full px-2.5 py-1.5 text-xs font-mono"
            />
          </div>
          <div>
            <label className="block text-xs text-ink-500 mb-1">Lookback (days)</label>
            <select
              value={lookback}
              onChange={(e) => setLookback(e.target.value)}
              className="field w-full px-2.5 py-1.5 text-xs"
            >
              <option value="90">90 days</option>
              <option value="180">180 days</option>
              <option value="365">1 year</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              onClick={run}
              disabled={mutation.isPending}
              className="btn-primary w-full py-1.5"
            >
              {mutation.isPending ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Play size={14} />
              )}
              Run Backtest
            </button>
          </div>
        </div>
        {strategies && (
          <p className="mt-2 text-xs text-ink-500">
            {(strategies.find((s: any) => s.id === strategy) as any)?.description}
          </p>
        )}
      </BentoCard>

      {result && !result.error && (
        <>
          {/* Performance metrics */}
          <div className="panels grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            {[
              {
                label: "Total Return",
                value: pct(result.total_return_pct),
                color: result.total_return_pct >= 0,
                before: result.gross && pct(result.gross.total_return_pct),
              },
              {
                label: "Benchmark",
                value: pct(result.benchmark_return_pct),
                color: result.benchmark_return_pct >= 0,
                before: result.gross && pct(result.gross.benchmark_return_pct),
              },
              {
                label: "Alpha",
                value: pct(result.alpha),
                color: result.alpha >= 0,
                before: result.gross && pct(result.gross.alpha),
              },
              { label: "Win Rate", value: `${result.win_rate}%`, color: result.win_rate > 50 },
              { label: "Sharpe", value: result.sharpe_ratio, color: result.sharpe_ratio > 1 },
              { label: "Max Drawdown", value: `-${result.max_drawdown_pct}%`, color: false },
            ].map((m: { label: string; value: any; color: boolean; before?: string }) => (
              <div key={m.label} className="strip">
                <p className="text-xs text-ink-400">
                  <Term>{m.label}</Term>
                </p>
                <p
                  className={cn(
                    "font-mono text-2xl font-bold",
                    m.color ? "text-emerald-400" : "text-crimson-400",
                  )}
                >
                  {m.value}
                </p>
                {m.before && <p className="text-xs text-ink-400">before costs {m.before}</p>}
              </div>
            ))}
          </div>

          {result.costs && (
            <div className="strip text-xs text-ink-400">
              <p className="mb-1 text-ink-200">
                Figures are after costs{result.tax_paid > 0 ? " and tax" : ""}, as if everything is
                sold on the last day (buy and hold too). Costs paid{" "}
                <span className="font-mono text-ink-100">
                  {cur}
                  {groupDigits(result.costs_paid, cur)}
                </span>
                {result.costs.market === "IN" && (
                  <>
                    , tax{" "}
                    <span className="font-mono text-ink-100">
                      {cur}
                      {groupDigits(result.tax_paid, cur)}
                    </span>
                  </>
                )}
              </p>
              <p className="text-xs text-ink-400">Assumed: {result.costs.notes.join("; ")}.</p>
            </div>
          )}

          {/* Equity curve */}
          <BentoCard
            span="col-span-12"
            title={`${tested}: the strategy against buying and holding`}
          >
            <ResponsiveContainer width="100%" height={300}>
              <ComposedChart data={result.equity_curve}>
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
                  tickFormatter={(v: number) => groupDigits(v, cur, 0)}
                  width={64}
                />
                <Tooltip contentStyle={tooltipStyle} labelFormatter={shortDay} />
                <Legend />
                <ReferenceLine
                  y={Number(capital)}
                  stroke="rgba(255,255,255,0.1)"
                  strokeDasharray="3 3"
                />
                <Line
                  dataKey="value"
                  stroke="#ff4d6a"
                  strokeWidth={2}
                  dot={false}
                  name="Strategy (after costs)"
                />
                <Line
                  dataKey="gross"
                  stroke="#ff4d6a"
                  strokeOpacity={0.35}
                  strokeWidth={1}
                  dot={false}
                  name="Strategy (before costs)"
                />
                <Line
                  dataKey="benchmark"
                  stroke="#6ee7b7"
                  strokeWidth={1}
                  dot={false}
                  name="Buy & Hold"
                  strokeDasharray="5 5"
                />
              </ComposedChart>
            </ResponsiveContainer>
          </BentoCard>

          {result.walk_forward && (
            <WalkForward wf={result.walk_forward} strategy={result.strategy} />
          )}

          {/* Trade stats + log */}
          <div className="panels lg:grid-cols-2">
            <BentoCard span="col-span-1" title="Trade Statistics">
              <div className="space-y-1 text-xs">
                <Row k="Total Trades" v={result.num_trades} />
                <Row k="Wins" v={result.num_wins} />
                <Row k="Losses" v={result.num_losses} />
                <Row k="Win Rate" v={`${result.win_rate}%`} />
                <Row k="Avg Win" v={`+${result.avg_win}%`} />
                <Row k="Avg Loss" v={`${result.avg_loss}%`} />
                <Row k="Final Value" v={`${cur}${groupDigits(result.final_value, cur)}`} />
              </div>
            </BentoCard>

            <BentoCard span="col-span-1" title="Recent Trades">
              <div className="max-h-48 overflow-y-auto space-y-1">
                {result.trades.map((t: any, i: number) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded-lg px-2 py-1 hover:bg-white/[0.03]"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "rounded-md px-1.5 py-0.5 text-xs font-bold",
                          t.action === "BUY"
                            ? "bg-emerald-500/15 text-emerald-400"
                            : "bg-crimson-600/15 text-crimson-400",
                        )}
                      >
                        {t.action}
                      </span>
                      <span className="text-xs text-ink-400">{t.date}</span>
                    </div>
                    <div className="text-right text-xs font-mono">
                      <span className="text-ink-100">
                        {cur}
                        {t.price}
                      </span>
                      {t.pnl_pct !== undefined && (
                        <span
                          className={cn(
                            "ml-2",
                            t.pnl_pct >= 0 ? "text-emerald-400" : "text-crimson-400",
                          )}
                        >
                          {t.pnl_pct >= 0 ? "+" : ""}
                          {t.pnl_pct}%
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </BentoCard>
          </div>
        </>
      )}

      {result?.error && <div className="strip text-sm text-crimson-300">{result.error}</div>}

      {!result && (
        <p className="strip flex min-h-[40vh] items-center justify-center text-sm text-ink-400">
          {mutation.isError
            ? "The test could not run right now. Try again in a minute."
            : `Testing ${tested} on the past year of prices...`}
        </p>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: any }) {
  return (
    <div className="flex justify-between border-b border-white/[0.03] py-1">
      <span className="text-ink-500">{k}</span>
      <span className="font-mono text-ink-100">{v}</span>
    </div>
  );
}
