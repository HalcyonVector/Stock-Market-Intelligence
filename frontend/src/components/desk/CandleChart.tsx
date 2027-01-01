"use client";
import { useState } from "react";
import { pct } from "@/lib/utils";
import { useWidth } from "@/lib/useWidth";

export type Bar = {
  ts: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number | null;
};

const RIGHT = 58; // room for the price labels
const TOP = 20;
const VOLUME = 44;
const BOTTOM = 24;
const STEPS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000];

const shortDate = (ts: string) =>
  new Date(ts).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** One date label per month, or every few sessions when the range is short. */
function dateLabels(bars: Bar[], width: number): { i: number; text: string }[] {
  const spanDays = (Date.parse(bars[bars.length - 1].ts) - Date.parse(bars[0].ts)) / 86_400_000;
  if (spanDays < 50) {
    const every = Math.max(1, Math.ceil(bars.length / Math.max(2, Math.floor(width / 90))));
    return bars
      .map((b, i) => ({ i, text: shortDate(b.ts) }))
      .filter(({ i }) => i % every === 0 && i < bars.length - 1);
  }
  const months = bars
    .map((b, i) => ({ i, month: b.ts.slice(0, 7) }))
    .filter((m, i, all) => i > 0 && m.month !== all[i - 1].month);
  const every = Math.ceil(months.length / Math.max(2, Math.floor(width / 84)));
  const perBar = width / bars.length;
  return months
    .filter((m, n) => n % every === 0 && (bars.length - m.i) * perBar > 20)
    .map(({ i, month }) => ({
      i,
      text: new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
        month: "long",
        timeZone: "UTC",
      }),
    }));
}

/** Daily candles with volume underneath. The largest moves are labelled, and
 *  pointing at a day shows its prices. */
export function CandleChart({
  bars,
  height,
  name,
  marks = 4,
}: {
  bars: Bar[];
  height: number;
  name: string;
  marks?: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);

  const high = Math.max(...bars.map((b) => b.high));
  const low = Math.min(...bars.map((b) => b.low));
  const plotW = Math.max(0, width - RIGHT);
  const plotH = height - TOP - VOLUME - BOTTOM;
  const slot = plotW / Math.max(1, bars.length);
  const x = (i: number) => slot * (i + 0.5);
  const y = (price: number) => TOP + ((high - price) / (high - low || 1)) * plotH;
  const maxVolume = Math.max(1, ...bars.map((b) => b.volume ?? 0));
  const volumeBase = height - BOTTOM;

  const step = STEPS.find((s) => (high - low) / s < plotH / 46) ?? 10_000;
  const ticks: number[] = [];
  for (let v = Math.ceil(low / step) * step; v <= high; v += step) ticks.push(v);

  const moves = bars
    .slice(1)
    .map((b, i) => ({ i: i + 1, change: (b.close / bars[i].close - 1) * 100 }))
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
  // Skip a label that would sit on top of one already placed.
  const labelled: typeof moves = [];
  for (const m of moves) {
    if (labelled.length === marks) break;
    if (labelled.every((l) => Math.abs(x(l.i) - x(m.i)) > 46)) labelled.push(m);
  }

  const first = bars[0];
  const last = bars[bars.length - 1];
  const shown = hover != null ? bars[hover] : null;

  return (
    <div ref={ref} className="relative min-w-0" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className="chart-text chart-halo block"
          role="img"
          aria-label={`${name}, daily prices from ${shortDate(first.ts)} to ${shortDate(last.ts)}: ${pct((last.close / first.close - 1) * 100)}, between ${low.toFixed(0)} and ${high.toFixed(0)}.`}
          onPointerMove={(e) => {
            const left = e.currentTarget.getBoundingClientRect().left;
            const i = Math.floor((e.clientX - left) / slot);
            setHover(i >= 0 && i < bars.length ? i : null);
          }}
          onPointerLeave={() => setHover(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={0} x2={plotW} y1={y(v)} y2={y(v)} className="stroke-ink-200/20" />
              <text x={plotW + 8} y={y(v) + 4}>
                {v.toLocaleString("en-US")}
              </text>
            </g>
          ))}
          {dateLabels(bars, plotW).map(({ i, text }) => (
            <text key={i} x={x(i)} y={height - 5}>
              {text}
            </text>
          ))}
          {hover != null && (
            <line
              x1={x(hover)}
              x2={x(hover)}
              y1={TOP}
              y2={volumeBase}
              className="stroke-ink-200/60"
            />
          )}
          {bars.map((b, i) => {
            const body = Math.max(1, Math.min(13, slot * 0.64));
            const volumeH = ((b.volume ?? 0) / maxVolume) * (VOLUME - 8);
            const tone =
              b.close >= b.open
                ? "fill-emerald-400 stroke-emerald-400"
                : "fill-[#ff4d6a] stroke-[#ff4d6a]";
            return (
              <g key={b.ts}>
                <rect
                  x={x(i) - body / 2}
                  width={body}
                  y={volumeBase - volumeH}
                  height={volumeH}
                  className="fill-ink-200/40"
                />
                <g className={tone}>
                  <line x1={x(i)} x2={x(i)} y1={y(b.high)} y2={y(b.low)} strokeWidth={1.2} />
                  <rect
                    x={x(i) - body / 2}
                    width={body}
                    y={y(Math.max(b.open, b.close))}
                    height={Math.max(1, Math.abs(y(b.open) - y(b.close)))}
                    stroke="none"
                  />
                </g>
              </g>
            );
          })}
          {hover == null &&
            labelled.map(({ i, change }) => (
              <text
                key={i}
                x={Math.max(20, Math.min(x(i), plotW - 20))}
                y={change > 0 ? Math.max(12, y(bars[i].high) - 7) : y(bars[i].low) + 16}
                textAnchor="middle"
                className="font-semibold"
              >
                {pct(change)}
              </text>
            ))}
        </svg>
      )}
      {shown && (
        <p className="pointer-events-none absolute left-0 top-0 rounded bg-base-950 px-2 py-1 font-mono text-xs text-ink-100">
          {shortDate(shown.ts)}: open {shown.open.toFixed(2)}, high {shown.high.toFixed(2)}, low{" "}
          {shown.low.toFixed(2)}, close {shown.close.toFixed(2)}
        </p>
      )}
    </div>
  );
}
