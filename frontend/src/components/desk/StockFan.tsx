"use client";
import { useMemo } from "react";
import { pct } from "@/lib/utils";
import { useWidth } from "@/lib/useWidth";

type Path = (number | null)[];
const COLOUR: Record<string, string> = { US: "#f5eef0", IN: "#f5a524" };
const RULES = [-50, 0, 100, 300];
const LABELS = 118;
const BOTTOM = 22;

// A log scale, so doubling and halving are the same distance from zero.
const scale = (v: number) => Math.log(1 + Math.max(v, -95) / 100);

function medianPath(paths: Path[], length: number): Path {
  return Array.from({ length }, (_, i) => {
    const known = paths
      .map((p) => p[i])
      .filter((v): v is number => v != null)
      .sort((a, b) => a - b);
    return known.length ? known[known.length >> 1] : null;
  });
}

/** Every tracked stock's past year, with the US and Indian medians on top. */
export function StockFan({ study, height }: { study: any; height: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();

  const { lines, medians, ends, dates } = useMemo(() => {
    const market = new Map<string, string>(study.stocks.map((s: any) => [s.symbol, s.market]));
    const dates: string[] = study.weekly.dates;
    const lines = Object.entries(study.weekly.paths as Record<string, Path>)
      .filter(([symbol]) => market.has(symbol))
      .map(([symbol, path]) => ({ symbol, path, market: market.get(symbol)! }));
    const medians = ["US", "IN"]
      .map((m) => ({
        name: m === "US" ? "US median" : "India median",
        market: m,
        path: medianPath(
          lines.filter((l) => l.market === m).map((l) => l.path),
          dates.length,
        ),
      }))
      .filter((m) => m.path.some((v) => v != null));
    const ends = lines
      .map((l) => ({ name: l.symbol, market: l.market, value: l.path[l.path.length - 1] }))
      .filter((e): e is { name: string; market: string; value: number } => e.value != null)
      .sort((a, b) => b.value - a.value);
    return { lines, medians, ends, dates };
  }, [study]);

  const values = lines.flatMap((l) => l.path.filter((v): v is number => v != null));
  const top = Math.max(scale(120), ...values.map(scale));
  const bottom = Math.min(scale(-55), ...values.map(scale));
  const plotW = Math.max(0, width - LABELS);
  const x = (i: number) => (i * plotW) / Math.max(1, dates.length - 1);
  const y = (v: number) => 8 + ((top - scale(v)) / (top - bottom)) * (height - BOTTOM - 14);
  const points = (path: Path) =>
    path
      .map((v, i) => (v == null ? null : `${x(i).toFixed(1)},${y(v).toFixed(1)}`))
      .filter(Boolean)
      .join(" ");

  // Name the best, the medians and the worst, then push the names apart.
  const room = Math.max(1, Math.floor((height - 60) / 34) - 1);
  const labels = [
    ...ends.slice(0, room),
    ...medians.map((m) => ({
      name: m.name,
      market: m.market,
      value: m.path[m.path.length - 1] ?? 0,
      bold: true,
    })),
    ...ends.slice(-room),
  ]
    .sort((a, b) => b.value - a.value)
    .map((l) => ({ ...l, y: y(l.value) + 4 }));
  for (let i = 1; i < labels.length; i++) labels[i].y = Math.max(labels[i].y, labels[i - 1].y + 16);
  for (let i = labels.length - 1; i >= 0; i--) {
    const limit = i === labels.length - 1 ? height - BOTTOM : labels[i + 1].y - 16;
    labels[i].y = Math.min(labels[i].y, limit);
  }

  const quarters = dates
    .map((d, i) => ({ i, month: d.slice(0, 7) }))
    .filter((d, n, all) => n > 0 && d.month !== all[n - 1].month)
    .filter((_, n) => n % 4 === 1);

  return (
    <div ref={ref} className="min-w-0" style={{ height }}>
      {width > 0 && (
        <svg
          width={width}
          height={height}
          className="chart-text block"
          role="img"
          aria-label={`Past year of ${lines.length} stocks. ${medians.map((m) => `${m.name} ${pct(m.path[m.path.length - 1] ?? 0)}`).join(", ")}.`}
        >
          {lines.map((l) => (
            <polyline
              key={l.symbol}
              points={points(l.path)}
              fill="none"
              stroke={COLOUR[l.market]}
              strokeOpacity={0.22}
            />
          ))}
          {RULES.filter((v) => scale(v) < top).map((v) => (
            <g key={v} className="chart-halo">
              <line
                x1={0}
                x2={plotW}
                y1={y(v)}
                y2={y(v)}
                className={v === 0 ? "stroke-ink-200/60" : "stroke-ink-200/20"}
              />
              <text x={2} y={y(v) - 5}>{`${v > 0 ? "+" : ""}${v}%`}</text>
            </g>
          ))}
          {medians.map((m) => (
            <g key={m.market} fill="none" strokeLinejoin="round">
              <polyline points={points(m.path)} stroke="#0a0506" strokeWidth={8} opacity={0.55} />
              <polyline points={points(m.path)} stroke={COLOUR[m.market]} strokeWidth={3.5} />
            </g>
          ))}
          {labels.map((l) => (
            <text
              key={l.name}
              x={plotW + 8}
              y={l.y}
              style={{ fill: COLOUR[l.market], fontWeight: "bold" in l ? 700 : 500 }}
            >
              {l.name} {l.value >= 0 ? "+" : ""}
              {l.value.toFixed(0)}%
            </text>
          ))}
          {quarters.map(({ i, month }) => (
            <text key={month} x={x(i)} y={height - 4}>
              {new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-GB", {
                month: "short",
                timeZone: "UTC",
              })}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
}
