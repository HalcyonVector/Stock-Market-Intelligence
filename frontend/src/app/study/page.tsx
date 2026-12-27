"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { YearFan } from "@/components/study/YearFan";
import { Decade } from "@/components/study/Decade";
import { DaySplit, Forest, RollingLink } from "@/components/study/Link";
import { SectorStrips, TuningSlope } from "@/components/study/Spread";
import {
  B,
  C,
  Lead,
  MKT,
  Market,
  Note,
  Stock,
  date,
  median,
  signed,
} from "@/components/study/shared";

/* Market Study: the README's findings, one question to a card. Every number, and every
 * sentence that depends on one, comes from the weekly GitHub Actions job
 * (backend/scripts/market_findings.py). */

const TH = "py-2 pr-3 text-left text-xs font-medium text-ink-500 last:pr-0";
const TD = "py-2 pr-3 last:pr-0";
const ROW = "border-t border-white/5";
const NUM = `${TD} font-mono text-ink-100`;
const link = "text-crimson-300 underline-offset-2 hover:underline";

function Header({ children }: { children?: React.ReactNode }) {
  return (
    <div>
      <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
        <BarChart3 size={24} className="text-crimson-400" aria-hidden /> Market Study
      </h1>
      <p className="text-sm text-ink-500">
        {children ?? "What a year of US and Indian prices shows, recomputed every week"}
      </p>
    </div>
  );
}

export default function StudyPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["study"],
    queryFn: () => api.study(),
    staleTime: 60 * 60_000,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Header />
        <div
          className="flex h-[60vh] items-center justify-center"
          role="status"
          aria-label="Loading the study"
        >
          <Loader2 className="animate-spin text-crimson-400" aria-hidden />
        </div>
      </div>
    );
  }
  if (isError || !data?.window) {
    return (
      <div className="space-y-4">
        <Header />
        <BentoCard span="col-span-12">
          <p className="py-8 text-center text-sm text-ink-500">
            The study hasn&apos;t been computed yet. The{" "}
            <span className="font-mono">Market study</span> GitHub Actions workflow writes it every
            week (or run <span className="font-mono">python -m scripts.market_findings</span>{" "}
            locally).
          </p>
        </BentoCard>
      </div>
    );
  }

  const stocks: Stock[] = data.stocks ?? [];
  const [start, end, days] = data.window;
  const {
    US: us,
    IN: india,
    rolling: ro,
    link_tests: lt,
    lag_study: ls,
    walk_forward: wf,
    selection_check: sc,
  } = data;
  const history: any[] = [...(data.history ?? [])].reverse().slice(0, 8);
  const outliers: any[] = data.outliers ?? [];
  const yearly = ro ? ro.points.filter((p: any) => ro.yearly.includes(p.end)) : [];
  const usYears = yearly.filter((p: any) => p.us > p.in).length;
  const close = Math.abs(us.median_return_pct - india.median_return_pct) < 5;
  const tossUp = ro && Math.abs(ro.us_ahead_pct - 50) <= 10;
  const bestHold = wf?.strategies?.length
    ? Math.max(...wf.strategies.map((s: any) => s.beat_hold_pct))
    : 0;
  // How many sectors have a wider spread inside than there is between sectors.
  const bySector = Object.values(
    stocks.reduce<Record<string, number[]>>((a, s) => {
      (a[s.sector] ??= []).push(s.return_pct);
      return a;
    }, {}),
  ).filter((v) => v.length >= 3);
  const mids = bySector.map(median);
  const between = Math.max(...mids) - Math.min(...mids);
  const wider = bySector.filter((v) => Math.max(...v) - Math.min(...v) > between).length;
  const noise = lt?.without_strongest_quarter && lt.without_strongest_quarter.lo <= 0;

  return (
    <div className="space-y-4">
      <Header>
        {stocks.length} US and Indian stocks, {date(start)} to {date(end)}, recomputed every week
      </Header>

      <div className="bento">
        <BentoCard span="col-span-12" title="How did the year go?">
          <Lead>
            The typical US stock returned <B c={C.US}>{signed(us.median_return_pct)}</B> and the
            typical Indian one <B c={C.IN}>{signed(india.median_return_pct)}</B>.{" "}
            {close
              ? "Those two numbers are close. The stocks behind them are not."
              : "Behind each number is a far wider spread of stocks."}
          </Lead>
          {data.weekly && <YearFan weekly={data.weekly} stocks={stocks} />}
        </BentoCard>

        <BentoCard span="col-span-12 lg:col-span-7" title="The year in numbers">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    {days} trading days
                  </th>
                  <th scope="col" className={TH} style={{ color: C.US }}>
                    US
                  </th>
                  <th scope="col" className={TH} style={{ color: C.IN }}>
                    India
                  </th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Stocks that rose", (m: any) => `${m.share_rose_pct}%`],
                    ["Median volatility, annualised", (m: any) => `${m.median_volatility_pct}%`],
                    ["Median worst fall from a peak", (m: any) => `${m.median_max_drawdown_pct}%`],
                    [
                      "Average correlation between stocks",
                      (m: any) => m.avg_pairwise_correlation.toFixed(2),
                    ],
                  ] as [string, (m: any) => string][]
                ).map(([label, f]) => (
                  <tr key={label} className={ROW}>
                    <td className={`${TD} text-ink-400`}>{label}</td>
                    <td className={NUM}>{f(us)}</td>
                    <td className={NUM}>{f(india)}</td>
                  </tr>
                ))}
                <tr className={ROW}>
                  <td className={`${TD} text-ink-400`}>Index</td>
                  <td className={NUM}>S&amp;P 500 {signed(data.benchmarks_pct?.SPY)}</td>
                  <td className={NUM}>Nifty {signed(data.benchmarks_pct?.["^NSEI"])}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </BentoCard>

        <BentoCard span="col-span-12 lg:col-span-5" title="Which market was rougher?">
          <div className="text-sm leading-relaxed text-ink-300">
            <p>
              {us.median_volatility_pct > india.median_volatility_pct ? "US" : "Indian"} stocks were
              the rougher ride this year, and{" "}
              {india.avg_pairwise_correlation > us.avg_pairwise_correlation ? "Indian" : "US"}{" "}
              stocks moved together more, which leaves less for diversification to do. The typical
              US stock fell {Math.abs(us.median_max_drawdown_pct)}% from a high at some point, the
              typical Indian one {Math.abs(india.median_max_drawdown_pct)}%.
            </p>
            {outliers.length > 0 && (
              <p className="mt-3">
                The extremes are checked, not trusted. This week&apos;s flags:{" "}
                {outliers.slice(0, 4).map((o, i) => (
                  <span key={o.symbol}>
                    {i > 0 && "; "}
                    <Link
                      href={`/stock/${o.symbol}`}
                      className="font-mono text-ink-100 hover:text-crimson-300"
                    >
                      {o.symbol}
                    </Link>{" "}
                    {signed(o.return_pct, 0)} (
                    {o.check === "built over many days"
                      ? "built over many days"
                      : o.check === "one-day jump that held"
                        ? `${signed(o.biggest_day_pct, 0)} on ${date(o.biggest_day, { day: "numeric", month: "short" })}, and it held`
                        : "jumped and reversed, so possibly a bad price"}
                    )
                  </span>
                ))}
                . Medians are used throughout so that no single stock can move the result.
              </p>
            )}
          </div>
        </BentoCard>

        {ro && (
          <BentoCard span="col-span-12" title="Does the US usually win?">
            <Lead>
              {tossUp ? "No." : ro.us_ahead_pct > 50 ? "Usually, yes." : "No, India does."} Repeat
              the comparison for every 1-year window since{" "}
              {date(ro.points[0].end, { month: "short", year: "numeric" })} and the typical US stock
              came out ahead in <B>{Math.round(ro.us_ahead_pct)}%</B> of them
              {tossUp && ", close to a coin toss"}.{" "}
              {ro.us_ahead_usd_pct != null && (
                <>
                  Counting India in dollars, which charges it for the weaker rupee, makes it{" "}
                  <B>{Math.round(ro.us_ahead_usd_pct)}%</B>.
                </>
              )}{" "}
              Either market can lead by a wide margin for a year or more, so any single year is a
              poor guide.
            </Lead>
            <Decade points={ro.points} />
            <Note>
              Windows end monthly and overlap, so neighbours share most of their days: this is
              nearer to {yearly.length} separate years than {ro.windows} samples. In those separate
              years the US led {usYears} times. Both sides use today&apos;s list of stocks, which
              flatters the past because companies that failed or shrank aren&apos;t on it;
              &quot;Indices only&quot; avoids that (S&amp;P 500 with dividends, Nifty 50 without).
            </Note>
          </BentoCard>
        )}

        {lt && (
          <>
            <BentoCard
              span="col-span-12 lg:col-span-7"
              title="Does Wall Street set India's next day?"
            >
              <Lead>
                {lt.all.lo > 0 ? "A little." : "Not that the data can show."} Over ten years the
                correlation between a US session and the Nifty&apos;s next one is{" "}
                <B c={C.IN}>{lt.all.corr.toFixed(2)}</B>, with a 95% range of {lt.all.lo.toFixed(2)}{" "}
                to {lt.all.hi.toFixed(2)}. It explains about {Math.round(lt.all.corr ** 2 * 100)}%
                of the Nifty&apos;s daily moves.{" "}
                {lt.without_strongest_quarter &&
                  (noise ? (
                    <>
                      The past year looks similar at {lt.year.corr.toFixed(2)}, but drop its
                      strongest quarter and what is left can&apos;t be told apart from no link at
                      all.
                    </>
                  ) : (
                    <>
                      The past year holds up at {lt.year.corr.toFixed(2)}, even without its
                      strongest quarter.
                    </>
                  ))}
              </Lead>
              <Forest t={lt} />
              <Note>
                Bars are 95% ranges from resampling ten-day blocks 2,000 times. With{" "}
                {lt.sectors.length} sectors tested at once, one narrow miss or hit proves little.
                Sector lines are equal-weighted averages of the tracked Indian stocks. A correlation
                this size is not a trading signal.
              </Note>
            </BentoCard>
            <BentoCard span="col-span-12 lg:col-span-5" title="When does the link show up?">
              {ls && (
                <div className="mb-8">
                  <h4 className="mb-3 text-sm text-ink-300">
                    {Math.abs(ls.intraday_corr) < 0.1
                      ? "All of it in the opening gap"
                      : "Most of it in the opening gap"}
                  </h4>
                  <DaySplit gap={ls.gap_corr} rest={ls.intraday_corr} />
                  <p className="mt-3 text-xs leading-relaxed text-ink-500">
                    Past year.{" "}
                    {Math.abs(ls.intraday_corr) < 0.1 &&
                      "By the time you can trade the Nifty, the US move is already in the price."}
                  </p>
                </div>
              )}
              <h4 className="mb-2 text-sm text-ink-300">Year by year, it comes and goes</h4>
              <RollingLink rows={lt.rolling} />
              <p className="mt-1 text-xs text-ink-500">
                Each point is the year up to that date. The band cleared zero in{" "}
                {Math.round(lt.rolling_above_zero_pct)}% of them.
              </p>
            </BentoCard>
          </>
        )}

        <BentoCard span="col-span-12 xl:col-span-7" title="Which sectors carried the year?">
          <Lead>
            The median hides the spread: in {wider} of {bySector.length} sectors, the best and worst
            stocks finished further apart than the best and worst sectors did.
          </Lead>
          <SectorStrips stocks={stocks} />
          <Note>
            Sectors with at least 3 stocks. Returns above +120% or below -80% sit at the edge.
          </Note>
        </BentoCard>

        {wf?.strategies?.length > 0 && (
          <BentoCard
            span="col-span-12 xl:col-span-5"
            title="Can you tune a strategy to beat holding?"
          >
            <Lead>
              {bestHold < 50 ? "Not with these four." : "Sometimes."} Picking the best settings on
              two years of prices looked good on those two years. Traded on the six months that
              followed, repeatedly, the tuned strategies beat simply holding on{" "}
              <B>
                {Math.round(Math.min(...wf.strategies.map((s: any) => s.beat_hold_pct)))} to{" "}
                {Math.round(Math.max(...wf.strategies.map((s: any) => s.beat_hold_pct)))}%
              </B>{" "}
              of stocks, and beat their own default settings on{" "}
              {Math.round(Math.min(...wf.strategies.map((s: any) => s.beat_default_pct)))} to{" "}
              {Math.round(Math.max(...wf.strategies.map((s: any) => s.beat_default_pct)))}%.
            </Lead>
            <TuningSlope rows={wf.strategies} />
            <Note>
              Median return a year across {wf.strategies[0].stocks} stocks, after trading costs,
              before tax. Try one stock in the{" "}
              <Link href="/backtest" className={link}>
                Strategy Tester
              </Link>
              . Holding is flattered here too: these are companies that are still large today.
            </Note>
          </BentoCard>
        )}

        <BentoCard span="col-span-12 lg:col-span-6" title="What does a saver in India keep?">
          <Lead>
            After 5% inflation
            {Object.entries(data.real_returns_pct ?? {}).map(([k, v]: [string, any], i) => (
              <span key={k}>
                {i ? ", and " : ", "}
                {k
                  .replace("FD", "a fixed deposit at")
                  .replace("PPF", "the Public Provident Fund at")
                  .replace("at 30% slab", "in the 30% tax slab")}{" "}
                {v < 0 ? "loses" : "gains"} <B c={v < 0 ? "#ff6b81" : "#6ee7b7"}>{Math.abs(v)}%</B>{" "}
                a year
              </span>
            ))}
            . And buying a fund through a distributor costs you every year you hold it.
          </Lead>
          {data.direct_vs_regular?.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th scope="col" className={TH}>
                      Same fund, five-year return a year
                    </th>
                    <th scope="col" className={TH}>
                      Direct
                    </th>
                    <th scope="col" className={TH}>
                      Regular
                    </th>
                    <th scope="col" className={TH}>
                      Lost
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.direct_vs_regular.map((f: any) => (
                    <tr key={f.fund} className={ROW}>
                      <td className={`${TD} text-ink-300`}>{f.fund}</td>
                      <td className={NUM}>{f.direct["5y"]}%</td>
                      <td className={NUM}>{f.regular["5y"]}%</td>
                      <td className={`${TD} font-mono text-amber-300`}>
                        {(f.direct["5y"] - f.regular["5y"]).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <Note>
            The gap is the commission inside the Regular plan. Try your own numbers in{" "}
            <Link href="/invest" className={link}>
              Safe Invest
            </Link>
            .
          </Note>
        </BentoCard>

        {sc && (
          <BentoCard span="col-span-12 lg:col-span-6" title="Is the list of stocks a fair sample?">
            <Lead>
              The stocks are a hand-picked list: every S&amp;P 100 and Nifty 50 company plus other
              well-known names. Here is the same year measured on the index members alone.
            </Lead>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th scope="col" className={TH}>
                      Stocks
                    </th>
                    <th scope="col" className={TH}>
                      Median
                    </th>
                    <th scope="col" className={TH}>
                      Rose
                    </th>
                    <th scope="col" className={TH}>
                      Volatility
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(["US", "IN"] as Market[])
                    .filter((m) => sc[m])
                    .flatMap((m) =>
                      [
                        ["tracked", `${MKT[m]} list (${sc[m].tracked.stocks})`],
                        ["members", `${sc[m].index} (${sc[m].members.stocks})`],
                      ].map(([k, label]) => (
                        <tr key={m + k} className={ROW}>
                          <td className={TD} style={{ color: k === "tracked" ? C[m] : "#a9969b" }}>
                            {label}
                          </td>
                          <td className={NUM}>{signed(sc[m][k].median_return_pct)}</td>
                          <td className={NUM}>{sc[m][k].share_rose_pct}%</td>
                          <td className={NUM}>{sc[m][k].median_volatility_pct}%</td>
                        </tr>
                      )),
                    )}
                </tbody>
              </table>
            </div>
          </BentoCard>
        )}

        {history.length > 1 && (
          <BentoCard
            span="col-span-12 lg:col-span-6"
            title="Earlier weeks"
            subtitle="The same result as it stood each week"
          >
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr>
                    <th scope="col" className={TH}>
                      Year ending
                    </th>
                    <th scope="col" className={TH}>
                      US median
                    </th>
                    <th scope="col" className={TH}>
                      India median
                    </th>
                    <th scope="col" className={TH}>
                      Stocks
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h) => (
                    <tr key={h.end} className={ROW}>
                      <td className={`${TD} text-ink-300`}>{date(h.end)}</td>
                      <td className={NUM}>{signed(h.US.median_return_pct)}</td>
                      <td className={NUM}>{signed(h.IN.median_return_pct)}</td>
                      <td className={`${TD} font-mono text-ink-400`}>
                        {h.US.stocks} + {h.IN.stocks}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </BentoCard>
        )}

        <BentoCard span="col-span-12 lg:col-span-6" title="How it is measured">
          <p className="text-xs leading-relaxed text-ink-400">
            Adjusted daily closes from Yahoo Finance; fund returns from AMFI. Volatility is the
            annualised standard deviation of daily returns. Today&apos;s index members also leave
            out companies that were dropped during the year. The weekly rows jump when the list of
            stocks grows. Computed{" "}
            {data.generated_at ? new Date(data.generated_at).toLocaleString() : "weekly"}.
            Educational only, not advice.
          </p>
        </BentoCard>
      </div>
    </div>
  );
}
