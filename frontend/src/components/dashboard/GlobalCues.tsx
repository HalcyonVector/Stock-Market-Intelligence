"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { Globe2 } from "lucide-react";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn } from "@/lib/utils";

type Bar = { ts: string; close: number };
type Pair = { usDate: string; us: number; inDate: string | null; india: number | null };

const US = "#60a5fa",
  IN = "#f59e0b"; // same colours as the Market Study
const SHOWN = 12;

const signed = (v: number, d = 2) => `${v >= 0 ? "+" : ""}${v.toFixed(d)}%`;
const fmt = (d: string, o: Intl.DateTimeFormatOptions) =>
  new Date(d + "T00:00:00Z").toLocaleDateString(undefined, { ...o, timeZone: "UTC" });
const day = (d: string) => fmt(d, { weekday: "short", day: "numeric", month: "short" });

function moves(bars: Bar[] | undefined) {
  return (bars ?? [])
    .slice(1)
    .map((b, i) => ({ date: b.ts.slice(0, 10), pct: (b.close / bars![i].close - 1) * 100 }));
}

/** Each US session with the Nifty session that followed it (null if India
 *  hasn't traded since). */
function pairUp(us: Bar[] | undefined, india: Bar[] | undefined): Pair[] {
  const nifty = moves(india);
  return moves(us).map((m) => {
    const next = nifty.find((n) => n.date > m.date);
    return { usDate: m.date, us: m.pct, inDate: next?.date ?? null, india: next?.pct ?? null };
  });
}

/** Last night's US session, what the Nifty 50 did next, the recent run of such
 *  pairs, and what the past year says usually happens. */
export function GlobalCues() {
  const study = useQuery({
    queryKey: ["study"],
    queryFn: () => api.study(),
    staleTime: 60 * 60_000,
  });
  const spy = useQuery({
    queryKey: ["candles", "SPY", 45],
    queryFn: () => api.candles("SPY", "1d", 45),
    staleTime: 30 * 60_000,
  });
  const nifty = useQuery({
    queryKey: ["candles", "^NSEI", 45],
    queryFn: () => api.candles(encodeURIComponent("^NSEI"), "1d", 45),
    staleTime: 30 * 60_000,
  });

  const cues = study.data?.index_cues;
  const pairs = pairUp(spy.data as Bar[] | undefined, nifty.data as Bar[] | undefined);
  const last = pairs[pairs.length - 1];
  const recent = pairs.slice(-SHOWN);

  const big = last && cues ? Math.abs(last.us) >= cues.big_move_threshold_pct : false;
  const avgAfter =
    last && cues
      ? last.us >= 0
        ? cues.after_big_up_avg_nifty_pct
        : cues.after_big_down_avg_nifty_pct
      : null;
  const loading = spy.isLoading || study.isLoading;

  return (
    <BentoCard
      span=""
      title="Global Cues"
      subtitle="Last US session, and how the Nifty 50 usually follows"
      icon={<Globe2 size={14} className="text-sky-400" />}
      error={spy.isError && !spy.data}
      onRetry={() => spy.refetch()}
    >
      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-white/5" />
          ))}
        </div>
      ) : !last ? (
        <p className="py-6 text-center text-xs text-ink-500">
          US price history isn&apos;t available right now.
        </p>
      ) : (
        <div className="flex flex-1 flex-col gap-3">
          <div className="grid grid-cols-2 gap-4">
            <Move
              label={`S&P 500 · ${day(last.usDate)}`}
              color={US}
              pct={last.us}
              note={big ? "a big US day" : "an ordinary US day"}
            />
            <Move
              label="Nifty 50 next session"
              color={IN}
              pct={last.india}
              note={
                last.india == null
                  ? "India hasn't traded since"
                  : `${day(last.inDate!)} · ${Math.sign(last.india) === Math.sign(last.us) ? "followed" : "opposite"}`
              }
            />
          </div>

          {recent.length > 3 && <PairChart pairs={recent} />}

          {cues ? (
            <p className="text-[13px] leading-relaxed text-ink-300">
              {big ? (
                <>
                  After US moves of {cues.big_move_threshold_pct}% or more, the Nifty moved the same
                  way at its next session{" "}
                  <span className="font-semibold text-amber-300">
                    {cues.big_days_same_direction_pct}%
                  </span>{" "}
                  of the time
                  {avgAfter != null && <> (average {signed(avgAfter)})</>}.
                </>
              ) : (
                <>
                  Over the past year the Nifty moved the same way next session{" "}
                  <span className="font-semibold text-ink-100">
                    {cues.all_days_same_direction_pct}%
                  </span>{" "}
                  of the time, and{" "}
                  <span className="font-semibold text-amber-300">
                    {cues.big_days_same_direction_pct}%
                  </span>{" "}
                  after US moves of {cues.big_move_threshold_pct}% or more.
                </>
              )}
            </p>
          ) : (
            <p className="text-xs text-ink-500">
              Historical odds appear after the next weekly Market Study run.
            </p>
          )}
          <p className="text-[10px] text-ink-500">
            Past {cues?.sessions ?? "year's"} sessions, S&amp;P 500 (SPY) vs Nifty 50. A tendency,
            not a forecast.{" "}
            <Link href="/study" className="text-crimson-300 hover:text-crimson-200">
              See the study
            </Link>
          </p>
        </div>
      )}
    </BentoCard>
  );
}

function Move({
  label,
  color,
  pct,
  note,
}: {
  label: string;
  color: string;
  pct: number | null;
  note: string;
}) {
  return (
    <div className="min-w-0 border-l-2 pl-3" style={{ borderColor: color }}>
      <p className="truncate text-[11px] text-ink-400">{label}</p>
      <p
        className={cn(
          "font-mono text-2xl font-semibold leading-tight",
          pct == null ? "text-ink-400" : pct >= 0 ? "text-emerald-400" : "text-crimson-400",
        )}
      >
        {pct == null ? "pending" : signed(pct)}
      </p>
      <p className="text-[11px] text-ink-500">{note}</p>
    </div>
  );
}

/** Recent US sessions (left bar) beside the Nifty session that followed (right
 *  bar). Grows to fill whatever height the dashboard row gives the card. */
function PairChart({ pairs }: { pairs: Pair[] }) {
  const max = Math.max(0.5, ...pairs.flatMap((p) => [Math.abs(p.us), Math.abs(p.india ?? 0)]));
  const done = pairs.filter((p) => p.india != null);
  const same = done.filter((p) => Math.sign(p.india!) === Math.sign(p.us)).length;
  return (
    <figure className="flex min-h-[170px] flex-1 flex-col">
      <figcaption className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-[11px] text-ink-500">
        <span>
          <Swatch c={US} /> US session <Swatch c={IN} className="ml-2" /> Nifty&apos;s next
        </span>
        <span>
          same direction in{" "}
          <span className="font-mono text-ink-200">
            {same} of {done.length}
          </span>
        </span>
      </figcaption>
      <div
        className="relative flex flex-1 items-stretch gap-1"
        role="img"
        aria-label={`Last ${done.length} US sessions: the Nifty moved the same way next session ${same} times.`}
      >
        <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-white/15" />
        {pairs.map((p) => {
          const agree = p.india != null && Math.sign(p.india) === Math.sign(p.us);
          return (
            <div
              key={p.usDate}
              className={cn("flex flex-1 gap-px rounded-md px-0.5", agree && "bg-white/[0.045]")}
              title={`${day(p.usDate)}: S&P 500 ${signed(p.us)}\n${p.inDate ? `${day(p.inDate)}: Nifty ${signed(p.india!)}` : "Nifty: not traded yet"}`}
            >
              <HalfBar v={p.us} max={max} color={US} />
              <HalfBar v={p.india} max={max} color={IN} />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between font-mono text-[10px] text-ink-500">
        <span>{fmt(pairs[0].usDate, { day: "numeric", month: "short" })}</span>
        <span>tallest bar {max.toFixed(1)}%, shaded = same direction</span>
        <span>{fmt(pairs[pairs.length - 1].usDate, { day: "numeric", month: "short" })}</span>
      </div>
    </figure>
  );
}

function HalfBar({ v, max, color }: { v: number | null; max: number; color: string }) {
  if (v == null) return <div className="flex-1" />;
  const h = `${Math.max(1, (Math.abs(v) / max) * 48)}%`;
  return (
    <div className="relative flex-1">
      <div
        className={cn(
          "absolute inset-x-0",
          v >= 0 ? "bottom-1/2 rounded-t-sm" : "top-1/2 rounded-b-sm",
        )}
        style={{ height: h, background: color }}
      />
    </div>
  );
}

function Swatch({ c, className }: { c: string; className?: string }) {
  return (
    <span
      className={cn("mr-1 inline-block h-2 w-2 rounded-sm", className)}
      style={{ background: c }}
    />
  );
}
