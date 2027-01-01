"use client";
import { useQuery } from "@tanstack/react-query";
import { PanelEmpty } from "@/components/desk/Panel";
import { StockFan } from "@/components/desk/StockFan";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { api } from "@/lib/api";

const FEATURES = [
  [
    "Dashboard",
    "Index charts, a market map, movers, sectors, fear and greed, news and an AI summary",
  ],
  [
    "Market Study",
    "A year of US and Indian stocks compared, and whether the Nifty follows Wall Street",
  ],
  ["Portfolio Lab", "Mean-variance weights, Monte Carlo runs, stress tests and rebalancing"],
  ["AI Research", "A written report that combines technicals, fundamentals, sentiment and news"],
  ["Screener", "Filter every tracked stock by change, RSI, volume, P/E and company size"],
  ["Strategy Tester", "RSI, MACD, moving average and Bollinger rules against past prices"],
  ["Price forecast", "A seasonal model with 80% and 95% ranges on every stock page"],
  ["Compare Stocks", "Up to six stocks side by side: price, technicals and fundamentals"],
  ["Safe Invest", "PPF, fixed deposits, NPS and SIPs, with a goal planner and calculators"],
];

const whole = (n: number) => `${n >= 0 ? "+" : ""}${n.toFixed(0)}%`;

/** First visit only: what the site studies, shown with its own chart. */
export function LandingPage({ onEnter }: { onEnter: () => void }) {
  const { data: study, isLoading } = useQuery({
    queryKey: ["study"],
    queryFn: () => api.study(),
    staleTime: 60 * 60_000,
  });
  const ready = !!study?.weekly?.paths && !!study?.stocks;
  const button =
    "rounded bg-clay-400 px-6 py-3 text-base font-bold text-base-950 hover:bg-clay-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-clay-200";

  return (
    <div className="flex min-h-full flex-col bg-[radial-gradient(110%_90%_at_70%_0,#7a3617,#3a1d12_45%,#24140e_80%)]">
      <div className="mx-auto w-full max-w-[1500px] flex-1 px-5 sm:px-10">
        <section className="grid items-center gap-x-14 gap-y-8 py-10 lg:min-h-[78svh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]">
          <div>
            <p className="text-xl font-extrabold text-clay-400">StockIntel</p>
            <h1 className="mt-6 text-balance text-4xl font-extrabold leading-[1.08] text-ink-50 sm:text-6xl">
              US and Indian stocks, studied side by side
            </h1>
            <p className="mt-5 max-w-[46ch] text-lg leading-relaxed text-ink-200">
              {ready
                ? `Over the past year the middle US stock here returned ${whole(study.US.median_return_pct)} and the middle Indian stock ${whole(study.IN.median_return_pct)}. Open the dashboard to see what moved, and why.`
                : "How the two markets moved over the past year, what is moving today, and why."}
            </p>
            <button onClick={onEnter} className={`mt-8 ${button}`}>
              Open the dashboard
            </button>
            <p className="mt-4 text-sm text-ink-300">No sign-up. For learning, not advice.</p>
          </div>
          <div className="min-w-0">
            {ready ? (
              <StockFan study={study} height={460} />
            ) : (
              <PanelEmpty loading={isLoading} what="yearly study" />
            )}
            {ready && (
              <p className="mt-2 text-sm text-ink-300">
                Each line is one of {study.stocks.length} stocks over the past year: pale for the
                US, gold for India.
              </p>
            )}
          </div>
        </section>

        <section className="pb-16 pt-6">
          <h2 className="text-2xl font-bold text-ink-50">What is inside</h2>
          <dl className="mt-5 grid gap-x-12 md:grid-cols-2 xl:grid-cols-3">
            {FEATURES.map(([name, what]) => (
              <div key={name} className="border-t border-ink-200/20 py-4">
                <dt className="font-bold text-ink-50">{name}</dt>
                <dd className="mt-1 text-[15px] leading-relaxed text-ink-200">{what}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}
