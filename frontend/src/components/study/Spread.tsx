"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { C, MKT, Stock, median, signed, useWidth } from "./shared";

const CLIP = 120;

/** One row per sector, one dot per stock, so a median never hides how far
 *  apart its stocks ended up. */
export function SectorStrips({ stocks }: { stocks: Stock[] }) {
  const router = useRouter();
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hot, setHot] = useState<Stock | null>(null);
  const rows = useMemo(() => {
    const by: Record<string, Stock[]> = {};
    for (const s of stocks) (by[s.sector] ??= []).push(s);
    return Object.entries(by)
      .filter(([, v]) => v.length >= 3)
      .map(([sector, v]) => ({ sector, v, med: median(v.map((s) => s.return_pct)) }))
      .sort((a, b) => b.med - a.med);
  }, [stocks]);
  const narrow = w < 560,
    name = narrow ? 0 : 190,
    rowH = narrow ? 50 : 36,
    H = rows.length * rowH + 26;
  const X = (v: number) =>
    name + 10 + ((Math.max(-80, Math.min(CLIP, v)) + 80) / (CLIP + 80)) * (w - name - 20);
  return (
    <div>
      <p className="mb-3 min-h-5 text-xs text-ink-400" aria-live="polite">
        {hot ? (
          <>
            <span className="font-mono text-ink-100">{hot.symbol}</span> {MKT[hot.market]},{" "}
            {hot.sector}: {signed(hot.return_pct)}, volatility {hot.volatility_pct}%, worst fall{" "}
            {hot.max_drawdown_pct}%
          </>
        ) : (
          <>
            <i className="mr-1 inline-block h-2 w-2 rounded-full" style={{ background: C.US }} />
            US{" "}
            <i
              className="ml-3 mr-1 inline-block h-2 w-2 rounded-full"
              style={{ background: C.IN }}
            />
            India <i className="ml-3 mr-1.5 inline-block h-3 w-0.5 bg-ink-100 align-middle" />
            median
          </>
        )}
      </p>
      <div ref={ref}>
        {w > 0 && (
          <svg
            width={w}
            height={H}
            className="block"
            role="img"
            aria-label={`Median 1-year return by sector: ${rows.map((r) => `${r.sector} ${signed(r.med)}`).join(", ")}`}
            onPointerLeave={() => setHot(null)}
          >
            {[-50, 0, 50, 100].map((t) => (
              <g key={t}>
                <line
                  x1={X(t)}
                  x2={X(t)}
                  y1={0}
                  y2={H - 20}
                  stroke={t === 0 ? "rgba(255,255,255,0.35)" : C.faint}
                />
                <text
                  x={X(t)}
                  y={H - 4}
                  textAnchor="middle"
                  fontSize={11}
                  fill={C.axis}
                  className="font-mono"
                >
                  {signed(t, 0)}
                </text>
              </g>
            ))}
            {rows.map((r, i) => {
              const y = i * rowH + (narrow ? 34 : rowH / 2);
              return (
                <g key={r.sector}>
                  <text x={0} y={narrow ? y - 16 : y + 4} fontSize={12} fill="#c9b8bd">
                    {r.sector}{" "}
                    <tspan className="font-mono" fill="#f5eef0">
                      {signed(r.med, 0)}
                    </tspan>
                  </text>
                  {r.v.map((s) => {
                    // A stable small offset by name keeps close values apart.
                    const j =
                      ([...s.symbol].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 13) - 6;
                    return (
                      <circle
                        key={s.symbol}
                        cx={X(s.return_pct)}
                        cy={y + j}
                        r={hot?.symbol === s.symbol ? 6 : 4}
                        fill={C[s.market]}
                        fillOpacity={hot && hot.symbol !== s.symbol ? 0.3 : 0.75}
                        className="cursor-pointer"
                        onPointerEnter={() => setHot(s)}
                        onClick={() => router.push(`/stock/${s.symbol}`)}
                      />
                    );
                  })}
                  <line
                    x1={X(r.med)}
                    x2={X(r.med)}
                    y1={y - 11}
                    y2={y + 11}
                    stroke="#f5eef0"
                    strokeWidth={2}
                    pointerEvents="none"
                  />
                </g>
              );
            })}
          </svg>
        )}
        {!w && <div style={{ height: 360 }} />}
      </div>
    </div>
  );
}

type Strat = {
  id: string;
  name: string;
  stocks: number;
  median_pct_a_year: Record<string, number>;
  beat_hold_pct: number;
  beat_default_pct: number;
};

/** What each tuned strategy earned where it was tuned, then where it was
 *  traded, against simply holding. */
export function TuningSlope({ rows }: { rows: Strat[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const H = 320,
    l = 70,
    r = w < 520 ? 150 : 190;
  const hold = rows[0].median_pct_a_year.buy_hold;
  const top = Math.max(hold, ...rows.map((x) => x.median_pct_a_year.tuned_on)) + 2;
  const Y = (v: number) => 24 + ((top - v) / top) * (H - 40);
  // Push end labels apart when strategies finish close together.
  const ends = [...rows]
    .sort((a, b) => b.median_pct_a_year.walk_forward - a.median_pct_a_year.walk_forward)
    .reduce<{ x: Strat; y: number }[]>(
      (a, x) => [
        ...a,
        {
          x,
          y: Math.max(Y(x.median_pct_a_year.walk_forward), a.length ? a[a.length - 1].y + 17 : 0),
        },
      ],
      [],
    );
  return (
    <div ref={ref}>
      {w > 0 && (
        <svg
          width={w}
          height={H}
          role="img"
          aria-label={
            rows
              .map(
                (x) =>
                  `${x.name}: ${x.median_pct_a_year.tuned_on}% a year where tuned, ${x.median_pct_a_year.walk_forward}% where traded`,
              )
              .join("; ") + `; holding ${hold}%`
          }
        >
          <text x={l} y={12} textAnchor="middle" fontSize={12} fill="#c9b8bd">
            while tuning
          </text>
          <text x={w - r} y={12} textAnchor="middle" fontSize={12} fill="#c9b8bd">
            when traded
          </text>
          {[l, w - r].map((x) => (
            <line key={x} x1={x} x2={x} y1={20} y2={H - 10} stroke={C.faint} />
          ))}
          <line
            x1={l}
            x2={w - r}
            y1={Y(hold)}
            y2={Y(hold)}
            stroke="#6ee7b7"
            strokeDasharray="5 4"
            strokeWidth={1.5}
          />
          <text x={w - r + 8} y={Y(hold) + 4} fontSize={12} fill="#6ee7b7">
            <tspan className="font-mono">{hold.toFixed(1)}%</tspan> just holding
          </text>
          {rows.map((x) => {
            const a = x.median_pct_a_year.tuned_on,
              b = x.median_pct_a_year.walk_forward;
            return (
              <g key={x.id}>
                <line
                  x1={l}
                  y1={Y(a)}
                  x2={w - r}
                  y2={Y(b)}
                  stroke="#ff4d6a"
                  strokeWidth={2}
                  strokeOpacity={0.8}
                />
                <circle cx={l} cy={Y(a)} r={4} fill="#ff4d6a" />
                <circle cx={w - r} cy={Y(b)} r={4} fill="#ff4d6a" />
              </g>
            );
          })}
          {[...rows]
            .sort((a, b) => b.median_pct_a_year.tuned_on - a.median_pct_a_year.tuned_on)
            .reduce<{ v: number; y: number }[]>((a, x) => {
              const v = x.median_pct_a_year.tuned_on;
              return [...a, { v, y: Math.max(Y(v), a.length ? a[a.length - 1].y + 14 : 0) }];
            }, [])
            .map((e, i) => (
              <text
                key={i}
                x={l - 9}
                y={e.y + 4}
                textAnchor="end"
                fontSize={12}
                fill="#e0d3d7"
                className="font-mono"
              >
                {e.v.toFixed(1)}%
              </text>
            ))}
          {ends.map(({ x, y }) => (
            <text key={x.id} x={w - r + 8} y={y + 4} fontSize={12} fill="#e0d3d7">
              <tspan className="font-mono">{x.median_pct_a_year.walk_forward.toFixed(1)}%</tspan>{" "}
              {w < 520 ? x.name.split(" ")[0] : x.name}
            </text>
          ))}
        </svg>
      )}
      {!w && <div style={{ height: H }} />}
    </div>
  );
}
