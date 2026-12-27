"use client";
import { useMemo, useState } from "react";
import { C, date, line, signed, useWidth } from "./shared";
import { cn } from "@/lib/utils";

type Pt = {
  end: string;
  us: number;
  in: number;
  in_usd?: number;
  spy?: number | null;
  nifty?: number | null;
  us_n: number;
  in_n: number;
  us_vol: number;
  in_vol: number;
};
type View = "local" | "usd" | "index";
const VIEWS: [View, string][] = [
  ["local", "Own currency"],
  ["usd", "India in dollars"],
  ["index", "Indices only"],
];
const pair = (p: Pt, v: View): [number, number] | null => {
  const a = v === "index" ? p.spy : p.us,
    b = v === "index" ? p.nifty : v === "usd" ? p.in_usd : p.in;
  return a == null || b == null ? null : [a, b];
};

/** The 1-year result recomputed for every window of the past decade, with the
 *  gap between the markets filled in the leader's colour. */
export function Decade({ points }: { points: Pt[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [view, setView] = useState<View>("local");
  const [at, setAt] = useState<number | null>(null);
  const pts = useMemo(
    () =>
      points.flatMap((p) => {
        const v = pair(p, view);
        return v ? [{ p, a: v[0], b: v[1] }] : [];
      }),
    [points, view],
  );
  const H = 300,
    L = 40,
    R = 8,
    T = 10,
    Bm = 26;
  const ys = pts.flatMap((p) => [p.a, p.b]);
  const lo = Math.floor(Math.min(0, ...ys) / 20) * 20,
    hi = Math.ceil(Math.max(0, ...ys) / 20) * 20;
  const X = (i: number) => L + (i / (pts.length - 1)) * (w - L - R);
  const Y = (v: number) => T + ((hi - v) / (hi - lo)) * (H - T - Bm);
  const ahead = pts.filter((p) => p.a > p.b).length;

  // Split the band wherever the lines cross so each piece has one leader.
  const bands: { lead: "US" | "IN"; d: string }[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i],
      q = pts[i + 1],
      d0 = p.a - p.b,
      d1 = q.a - q.b;
    const poly = (x0: number, a0: number, b0: number, x1: number, a1: number, b1: number) =>
      line([
        [x0, Y(a0)],
        [x1, Y(a1)],
        [x1, Y(b1)],
        [x0, Y(b0)],
      ]) + "Z";
    if (d0 * d1 < 0) {
      const t = d0 / (d0 - d1),
        x = X(i) + t * (X(i + 1) - X(i)),
        y = p.a + t * (q.a - p.a);
      bands.push(
        { lead: d0 > 0 ? "US" : "IN", d: poly(X(i), p.a, p.b, x, y, y) },
        { lead: d1 > 0 ? "US" : "IN", d: poly(x, y, y, X(i + 1), q.a, q.b) },
      );
    } else
      bands.push({ lead: d0 + d1 > 0 ? "US" : "IN", d: poly(X(i), p.a, p.b, X(i + 1), q.a, q.b) });
  }
  const cur = pts[at ?? pts.length - 1];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <p className="text-sm text-ink-300">
          <span
            className="block font-mono text-5xl font-semibold tracking-tight"
            style={{ color: C.US }}
          >
            {Math.round((ahead / pts.length) * 100)}%
          </span>
          of {pts.length} windows had the US ahead
        </p>
        <div className="flex flex-wrap gap-1 text-xs" role="group" aria-label="How to compare">
          {VIEWS.map(([v, label]) => (
            <button
              key={v}
              onClick={() => setView(v)}
              aria-pressed={view === v}
              className={cn(
                "rounded-md px-2.5 py-1.5",
                view === v ? "bg-white/10 text-ink-100" : "text-ink-400 hover:text-ink-200",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div ref={ref} className="mt-3">
        {w > 0 && (
          <svg
            width={w}
            height={H}
            className="block touch-pan-y"
            role="img"
            aria-label={`One-year returns for windows ending ${pts[0].p.end} to ${pts[pts.length - 1].p.end}; the US was ahead in ${ahead} of ${pts.length}.`}
            onPointerMove={(e) => {
              const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
              setAt(
                Math.max(
                  0,
                  Math.min(pts.length - 1, Math.round(((x - L) / (w - L - R)) * (pts.length - 1))),
                ),
              );
            }}
            onPointerLeave={() => setAt(null)}
          >
            {Array.from({ length: (hi - lo) / 20 + 1 }, (_, i) => lo + i * 20).map((t) => (
              <g key={t}>
                <line
                  x1={L}
                  x2={w - R}
                  y1={Y(t)}
                  y2={Y(t)}
                  stroke={t === 0 ? "rgba(255,255,255,0.3)" : C.faint}
                />
                <text
                  x={L - 6}
                  y={Y(t) + 4}
                  textAnchor="end"
                  fontSize={11}
                  fill={C.axis}
                  className="font-mono"
                >
                  {t}%
                </text>
              </g>
            ))}
            {bands.map((b, i) => (
              <path key={i} d={b.d} fill={C[b.lead]} fillOpacity={0.28} />
            ))}
            <path
              d={line(pts.map((p, i) => [X(i), Y(p.a)]))}
              fill="none"
              stroke={C.US}
              strokeWidth={2}
            />
            <path
              d={line(pts.map((p, i) => [X(i), Y(p.b)]))}
              fill="none"
              stroke={C.IN}
              strokeWidth={2}
            />
            {pts.map(
              (p, i) =>
                i > 0 &&
                p.p.end.slice(0, 4) !== pts[i - 1].p.end.slice(0, 4) &&
                (w > 520 || +p.p.end.slice(0, 4) % 2 === 0) && (
                  <text
                    key={p.p.end}
                    x={X(i)}
                    y={H - 6}
                    textAnchor="middle"
                    fontSize={11}
                    fill={C.axis}
                  >
                    {p.p.end.slice(0, 4)}
                  </text>
                ),
            )}
            {at != null && (
              <line x1={X(at)} x2={X(at)} y1={T} y2={H - Bm} stroke="rgba(255,255,255,0.5)" />
            )}
          </svg>
        )}
        {!w && <div style={{ height: H }} />}
      </div>
      <p className="mt-1 text-xs text-ink-400">
        Year to {date(cur.p.end)}:{" "}
        <span style={{ color: C.US }}>
          {view === "index" ? "S&P 500" : "US"} {signed(cur.a)}
        </span>
        ,{" "}
        <span style={{ color: C.IN }}>
          {view === "index" ? "Nifty 50" : "India"} {signed(cur.b)}
        </span>
        {view !== "index" && (
          <span className="text-ink-500">
            {" "}
            (medians of {cur.p.us_n} and {cur.p.in_n} stocks listed all year)
          </span>
        )}
      </p>
    </div>
  );
}
