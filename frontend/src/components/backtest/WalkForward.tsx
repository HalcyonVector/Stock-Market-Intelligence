"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn } from "@/lib/utils";

type Fold = {
  train: [string, string];
  test: [string, string];
  params: Record<string, number>;
  is_default: boolean;
  train_pct: number;
  test_pct: number;
  hold_pct: number;
};
type WF = {
  from: string;
  to: string;
  sessions: number;
  settings_tried: number;
  results_pct: Record<string, number>;
  folds: Fold[];
};

const signed = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
const t = (d: string) => new Date(d + "T00:00:00Z").getTime();
const md = (d: string) =>
  new Date(d + "T00:00:00Z").toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const NAMES: Record<string, string> = {
  buy_threshold: "buy under",
  sell_threshold: "sell over",
  period: "period",
  fast: "fast",
  slow: "slow",
  signal: "signal",
  short_period: "short",
  long_period: "long",
  std_dev: "bands",
};
const RESULTS: [string, string, string][] = [
  ["walk_forward", "Tuned as you go", "#ff3b5c"],
  ["default", "Default settings", "#c9b8bd"],
  ["buy_hold", "Buy and hold", "#6ee7b7"],
  ["hindsight", "Best with hindsight", "#8a7479"],
];

/** Settings chosen on one stretch, scored on the next: was the good backtest
 *  skill or a lucky fit? */
export function WalkForward({ wf, strategy }: { wf: WF; strategy: string }) {
  const study = useQuery({
    queryKey: ["study"],
    queryFn: () => api.study(),
    staleTime: 60 * 60_000,
  });
  const wide = study.data?.walk_forward?.strategies?.find((s: any) => s.id === strategy);

  const t0 = t(wf.folds[0].train[0]),
    t1 = t(wf.folds[wf.folds.length - 1].test[1]);
  const x = (d: string) => ((t(d) - t0) / (t1 - t0)) * 100;
  const vals = [0, ...RESULTS.map(([k]) => wf.results_pct[k])];
  const lo = Math.min(...vals),
    hi = Math.max(...vals),
    span = hi - lo || 1;
  const px = (v: number) => ((v - lo) / span) * 100;

  return (
    <BentoCard
      span="col-span-12"
      title="Would tuning the settings have helped?"
      subtitle={`Choose the best of ${wf.settings_tried} settings on six months, trade the following weeks with it, repeat`}
    >
      <div className="grid gap-8 lg:grid-cols-[1.35fr_1fr]">
        <div>
          <div className="mb-2 flex flex-wrap gap-x-4 text-[11px] text-ink-500">
            <span>
              <i className="mr-1.5 inline-block h-2 w-4 rounded-sm border border-white/25 align-middle" />
              tuned on
            </span>
            <span>
              <i className="mr-1.5 inline-block h-2 w-2 rounded-l-sm bg-emerald-500 align-middle" />
              <i className="-ml-1.5 mr-1.5 inline-block h-2 w-2 rounded-r-sm bg-crimson-500 align-middle" />
              then traded (gain, loss)
            </span>
          </div>
          <ol className="space-y-3">
            {wf.folds.map((f) => (
              <li key={f.test[0]}>
                <div className="relative h-3.5" aria-hidden>
                  <div
                    className="absolute inset-y-0 rounded-l-sm border border-white/25"
                    style={{ left: `${x(f.train[0])}%`, width: `${x(f.test[0]) - x(f.train[0])}%` }}
                  />
                  <div
                    className={cn(
                      "absolute inset-y-0 rounded-r-sm",
                      f.test_pct > 0
                        ? "bg-emerald-500"
                        : f.test_pct < 0
                          ? "bg-crimson-500"
                          : "bg-ink-500",
                    )}
                    style={{
                      left: `${x(f.test[0])}%`,
                      width: `${Math.max(1, x(f.test[1]) - x(f.test[0]))}%`,
                    }}
                  />
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-ink-400">
                  <span className="font-mono text-ink-200">{signed(f.train_pct)}</span>
                  {" in tuning, then "}
                  {md(f.test[0])} to {md(f.test[1])}:{" "}
                  <span
                    className={cn(
                      "font-mono",
                      f.test_pct > 0
                        ? "text-emerald-400"
                        : f.test_pct < 0
                          ? "text-crimson-400"
                          : "text-ink-300",
                    )}
                  >
                    {f.test_pct === 0 ? "stayed in cash" : signed(f.test_pct)}
                  </span>
                  <span className="text-ink-500">
                    {" "}
                    (holding {signed(f.hold_pct)}) ·{" "}
                    {Object.entries(f.params)
                      .map(([k, v]) => `${NAMES[k] ?? k} ${v}`)
                      .join(", ")}
                    {f.is_default && " (default)"}
                  </span>
                </p>
              </li>
            ))}
          </ol>
        </div>

        <div>
          <p className="text-xs text-ink-400">
            All the traded stretches together, {md(wf.from)} to {md(wf.to)}
          </p>
          <ul className="mt-3 space-y-3">
            {RESULTS.map(([k, label, color]) => {
              const v = wf.results_pct[k];
              return (
                <li key={k}>
                  <div className="flex items-baseline justify-between text-xs">
                    <span className={k === "hindsight" ? "text-ink-500" : "text-ink-200"}>
                      {label}
                    </span>
                    <span className="font-mono text-sm" style={{ color }}>
                      {signed(v)}
                    </span>
                  </div>
                  <div className="relative mt-1 h-2">
                    <div
                      className="absolute inset-y-[-3px] w-px bg-white/25"
                      style={{ left: `${px(0)}%` }}
                    />
                    <div
                      className={cn(
                        "absolute inset-y-0 rounded-sm",
                        k === "hindsight" && "opacity-50",
                      )}
                      style={{
                        left: `${px(Math.min(0, v))}%`,
                        width: `${Math.max(0.6, Math.abs(px(v) - px(0)))}%`,
                        background: color,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <p className="mt-4 text-[11px] leading-relaxed text-ink-500">
            After trading costs, before tax. The hindsight row picks the winner after the fact, so
            nobody could have traded it. {wf.sessions} sessions on one stock is a small sample.
          </p>
          {wide && (
            <p className="mt-3 border-l-2 border-amber-400/70 pl-3 text-[13px] leading-relaxed text-ink-300">
              The same test on {wide.stocks} tracked stocks, traded over three and a half years:
              tuning this strategy beat buying and holding on{" "}
              <span className="font-semibold text-amber-300">{wide.beat_hold_pct}%</span> of them,
              and beat its own default settings on {wide.beat_default_pct}%. The median stock
              returned {signed(wide.median_pct_a_year.walk_forward)} a year tuned,{" "}
              {signed(wide.median_pct_a_year.buy_hold)} held.{" "}
              <Link href="/study" className="text-crimson-300 hover:text-crimson-200">
                Market Study
              </Link>
            </p>
          )}
        </div>
      </div>
    </BentoCard>
  );
}
