"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { C, MKT, Market, Stock, date, line, median, signed, useWidth } from "./shared";

type P = { symbol: string; market: Market; path: number[]; last: number };
const g = (pct: number) => Math.log(1 + Math.max(pct, -95) / 100); // equal ratios look equal
const TICKS = [-50, 0, 50, 100, 200, 400, 800];

/** Every tracked stock's year as one line. Both markets leave the same point
 *  in the middle: the US runs left, India runs right. */
export function YearFan({
  weekly,
  stocks,
}: {
  weekly: { dates: string[]; paths: Record<string, number[]> };
  stocks: Stock[];
}) {
  const router = useRouter();
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hot, setHot] = useState<string | null>(null);

  const lines: P[] = useMemo(
    () =>
      stocks
        .filter((s) => weekly.paths[s.symbol])
        .map((s) => {
          const path = weekly.paths[s.symbol];
          return { symbol: s.symbol, market: s.market, path, last: path[path.length - 1] };
        }),
    [weekly, stocks],
  );
  const med = useMemo(
    () =>
      Object.fromEntries(
        (["US", "IN"] as Market[]).map((m) => {
          const ps = lines.filter((l) => l.market === m);
          return [m, weekly.dates.map((_, i) => median(ps.map((p) => p.path[i])))];
        }),
      ) as Record<Market, number[]>,
    [lines, weekly],
  );

  const phone = w < 640;
  const H = phone ? 440 : 560,
    pad = { t: 26, b: 30, x: phone ? 58 : 108 };
  const all = lines.flatMap((l) => [Math.min(...l.path), Math.max(...l.path)]);
  const lo = g(Math.min(-50, ...all)),
    hi = g(Math.max(50, ...all));
  const n = weekly.dates.length - 1,
    mid = w / 2,
    half = Math.max(10, mid - pad.x);
  const X = (m: Market, i: number) => mid + (m === "US" ? -1 : 1) * (i / n) * half;
  const Y = (pct: number) => pad.t + ((hi - g(pct)) / (hi - lo)) * (H - pad.t - pad.b);

  // Name the stocks at the ends of each fan, skipping labels that would touch.
  const labels = useMemo(
    () =>
      (["US", "IN"] as Market[]).flatMap((m) => {
        const s = lines.filter((l) => l.market === m).sort((a, b) => b.last - a.last);
        const want = phone
          ? [...s.slice(0, 3), ...s.slice(-2)]
          : [...s.slice(0, 7), ...s.slice(-5)];
        const out: P[] = [];
        for (const l of want)
          if (
            out.every((o) => Math.abs(Y(o.last) - Y(l.last)) > 14) &&
            Math.abs(Y(l.last) - Y(med[m][n])) > 24
          )
            out.push(l);
        return out;
        // eslint-disable-next-line react-hooks/exhaustive-deps
      }),
    [lines, w],
  );

  const pick = (e: React.PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top;
    const m: Market = x < mid ? "US" : "IN";
    const t = Math.min(n, Math.max(0, (Math.abs(x - mid) / half) * n)),
      i = Math.floor(t),
      f = t - i;
    let best: P | null = null,
      d = 26;
    for (const l of lines) {
      if (l.market !== m) continue;
      const v = l.path[i] + f * ((l.path[i + 1] ?? l.path[i]) - l.path[i]);
      const dy = Math.abs(Y(v) - y);
      if (dy < d) {
        d = dy;
        best = l;
      }
    }
    setHot(best?.symbol ?? null);
  };
  const h = lines.find((l) => l.symbol === hot);
  const months = weekly.dates
    .map((d, i) => ({ d, i }))
    .filter(({ d, i }) => i > 2 && i < n - 1 && d.slice(0, 7) !== weekly.dates[i - 1].slice(0, 7))
    .filter((_, k) => k % (phone ? 5 : 3) === 1)
    .filter(({ i }) => (i / n) * half > 48); // clear of the start date in the middle

  return (
    <div>
      <div ref={ref} className="relative -mx-2 sm:mx-0">
        {w > 0 && (
          <svg
            width={w}
            height={H}
            className="block touch-pan-y select-none"
            role="img"
            aria-label={`One line per stock from ${weekly.dates[0]} to ${weekly.dates[n]}. The median US stock ended at ${signed(med.US[n], 0)}, the median Indian stock at ${signed(med.IN[n], 0)}. Best: ${labels[0]?.symbol} ${signed(labels[0]?.last, 0)}.`}
            onPointerMove={pick}
            onPointerDown={pick}
            onPointerLeave={(e) => e.pointerType === "mouse" && setHot(null)}
            onClick={(e) => {
              if (h && (e.nativeEvent as PointerEvent).pointerType === "mouse")
                router.push(`/stock/${h.symbol}`);
            }}
            style={{ cursor: hot ? "pointer" : "default" }}
          >
            {TICKS.filter((t) => g(t) >= lo && g(t) <= hi).map((t) => (
              <g key={t}>
                <line
                  x1={pad.x}
                  x2={w - pad.x}
                  y1={Y(t)}
                  y2={Y(t)}
                  stroke={t === 0 ? "rgba(255,255,255,0.35)" : C.faint}
                  strokeDasharray={t === 0 ? undefined : "2 5"}
                />
                {t !== 0 && (
                  <text
                    x={mid}
                    y={Y(t) - 4}
                    textAnchor="middle"
                    fontSize={11}
                    fill={C.axis}
                    className="font-mono"
                  >
                    {signed(t, 0)}
                  </text>
                )}
              </g>
            ))}
            {lines.map((l) => (
              <path
                key={l.symbol}
                d={line(l.path.map((v, i) => [X(l.market, i), Y(v)]))}
                fill="none"
                stroke={C[l.market]}
                strokeWidth={1}
                strokeOpacity={hot ? 0.1 : 0.3}
                strokeLinejoin="round"
              />
            ))}
            {(["US", "IN"] as Market[]).map((m) => (
              <g key={m} opacity={hot ? 0.45 : 1}>
                <path
                  d={line(med[m].map((v, i) => [X(m, i), Y(v)]))}
                  fill="none"
                  stroke="#0a0506"
                  strokeWidth={7}
                />
                <path
                  d={line(med[m].map((v, i) => [X(m, i), Y(v)]))}
                  fill="none"
                  stroke={C[m]}
                  strokeWidth={3.5}
                />
                <text
                  x={X(m, n) + (m === "US" ? -8 : 8)}
                  y={Y(med[m][n]) + 1}
                  textAnchor={m === "US" ? "end" : "start"}
                  fill={C[m]}
                  fontWeight={600}
                >
                  <tspan fontSize={phone ? 12 : 16} className="font-mono">
                    {signed(med[m][n], 0)}
                  </tspan>
                  <tspan x={X(m, n) + (m === "US" ? -8 : 8)} dy={14} fontSize={11} fontWeight={400}>
                    median
                  </tspan>
                </text>
              </g>
            ))}
            {!hot &&
              labels.map((l) => (
                <text
                  key={l.symbol}
                  x={X(l.market, n) + (l.market === "US" ? -8 : 8)}
                  y={Y(l.last) + 4}
                  textAnchor={l.market === "US" ? "end" : "start"}
                  fontSize={phone ? 10 : 11}
                  fill="#c9b8bd"
                  className="font-mono"
                >
                  {phone ? l.symbol.slice(0, 8) : `${l.symbol} ${signed(l.last, 0)}`}
                </text>
              ))}
            {h &&
              (() => {
                const x = X(h.market, n),
                  y = Y(h.last),
                  us = h.market === "US";
                return (
                  <g pointerEvents="none">
                    <path
                      d={line(h.path.map((v, i) => [X(h.market, i), Y(v)]))}
                      fill="none"
                      stroke="#f5eef0"
                      strokeWidth={2}
                    />
                    <circle cx={x} cy={y} r={3.5} fill="#f5eef0" />
                    <text
                      x={x + (us ? 8 : -8)}
                      y={Math.max(14, y - 10)}
                      textAnchor={us ? "start" : "end"}
                      fontSize={14}
                      fontWeight={600}
                      fill="#f5eef0"
                      stroke="#0a0506"
                      strokeWidth={4}
                      paintOrder="stroke"
                      className="font-mono"
                    >
                      {h.symbol} {signed(h.last, 0)}
                    </text>
                  </g>
                );
              })()}
            {months.flatMap(({ d, i }) =>
              (["US", "IN"] as Market[]).map((m) => (
                <text
                  key={m + d}
                  x={X(m, i)}
                  y={H - 8}
                  textAnchor="middle"
                  fontSize={11}
                  fill={C.axis}
                >
                  {date(d, { month: "short" })}
                </text>
              )),
            )}
            <text x={mid} y={H - 8} textAnchor="middle" fontSize={11} fill="#f5eef0">
              {date(weekly.dates[0], { month: "short", year: "2-digit" })}
            </text>
            <circle cx={mid} cy={Y(0)} r={4} fill="#f5eef0" />
          </svg>
        )}
        {!w && <div style={{ height: 560 }} />}
        <p
          className="pointer-events-none absolute left-2 top-0 text-sm font-semibold sm:left-0 sm:text-lg"
          style={{ color: C.US }}
        >
          {lines.filter((l) => l.market === "US").length} {MKT.US} stocks
        </p>
        <p
          className="pointer-events-none absolute right-2 top-0 text-sm font-semibold sm:right-0 sm:text-lg"
          style={{ color: C.IN }}
        >
          {lines.filter((l) => l.market === "IN").length} Indian stocks
        </p>
      </div>
      {/* Touch has no hover: a tap names the line, this link opens it. */}
      <p className="mt-1 h-6 text-sm sm:hidden" aria-live="polite">
        {h ? (
          <Link href={`/stock/${h.symbol}`} className="text-crimson-300">
            Open {h.symbol} ({signed(h.last, 0)})
          </Link>
        ) : (
          <span className="text-ink-400">Tap a line to name it</span>
        )}
      </p>
      <p className="mt-1 text-xs text-ink-500">
        Time runs outwards from the middle. One line per stock, weekly, in its own currency; equal
        percentage changes are drawn at equal heights.
        <span className="hidden sm:inline">
          {" "}
          Point at a line to name it, click to open the stock.
        </span>
      </p>
    </div>
  );
}
