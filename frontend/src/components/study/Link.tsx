"use client";
import { C, Range, useWidth, line } from "./shared";

type Sector = { sector: string; stocks: number; year: Range; all: Range };
export type LinkTests = {
  from: string;
  year: Range;
  all: Range;
  without_strongest_quarter: (Range & { quarter: string }) | null;
  rolling: ({ end: string } & Range)[];
  rolling_above_zero_pct: number;
  sectors: Sector[];
};

const LO = -0.2,
  HI = 0.6;

/** Correlations with their 95% ranges on one axis. A range that touches zero
 *  can't be told apart from no link. */
export function Forest({ t }: { t: LinkTests }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const name = w < 560 ? 124 : 190;
  const X = (v: number) =>
    name + ((Math.max(LO, Math.min(HI, v)) - LO) / (HI - LO)) * (w - name - 44);
  const rows: { label: string; sub?: string; a: Range; b?: Range; strong?: boolean }[] = [
    { label: "Nifty 50, ten years", a: t.all, strong: true },
    { label: "Nifty 50, past year", a: t.year, strong: true },
    ...(t.without_strongest_quarter
      ? [
          {
            label: "Past year without",
            sub: t.without_strongest_quarter.quarter.replace("Q", " Q"),
            a: t.without_strongest_quarter,
            strong: true,
          },
        ]
      : []),
    ...t.sectors.map((s) => ({
      label: s.sector.replace(" Services", ""),
      sub: `${s.stocks} stocks`,
      a: s.all,
      b: s.year,
    })),
  ];
  const rowH = 34,
    head = 3 * rowH + 34,
    H = head + t.sectors.length * rowH + 24;
  const y = (i: number) =>
    i < rows.length - t.sectors.length
      ? i * rowH + 18
      : head + (i - (rows.length - t.sectors.length)) * rowH + 18;
  return (
    <div ref={ref}>
      {w > 0 && (
        <svg
          width={w}
          height={H}
          role="img"
          aria-label={`Correlation between a US session and India's next one. Ten years: ${t.all.corr}, range ${t.all.lo} to ${t.all.hi}. Past year: ${t.year.corr}, range ${t.year.lo} to ${t.year.hi}.`}
        >
          {[-0.2, 0, 0.2, 0.4, 0.6].map((v) => (
            <g key={v}>
              <line
                x1={X(v)}
                x2={X(v)}
                y1={0}
                y2={H - 20}
                stroke={v === 0 ? "rgba(255,255,255,0.55)" : C.faint}
              />
              <text
                x={X(v)}
                y={H - 4}
                textAnchor="middle"
                fontSize={11}
                fill={C.axis}
                className="font-mono"
              >
                {v === 0 ? "0" : v.toFixed(1)}
              </text>
            </g>
          ))}
          <text x={0} y={head - 8} fontSize={11} fill={C.axis}>
            By Indian sector: <tspan fill={C.IN}>ten years</tspan>,{" "}
            <tspan fill="#f5eef0">past year</tspan>
          </text>
          {rows.map((r, i) => {
            const c = r.a.lo > 0 ? C.IN : "#a9969b",
              yy = y(i);
            return (
              <g key={r.label + i}>
                <text
                  x={0}
                  y={yy + 4}
                  fontSize={r.strong ? 13 : 12}
                  fill={r.strong ? "#f5eef0" : "#c9b8bd"}
                >
                  {r.label}
                  {r.sub && w >= 560 && (
                    <tspan fill={C.axis} fontSize={11}>
                      {" "}
                      {r.sub}
                    </tspan>
                  )}
                </text>
                {r.sub && r.strong && w < 560 && (
                  <text x={0} y={yy + 17} fontSize={10} fill={C.axis}>
                    {r.sub}
                  </text>
                )}
                <line
                  x1={X(r.a.lo)}
                  x2={X(r.a.hi)}
                  y1={yy - (r.b ? 4 : 0)}
                  y2={yy - (r.b ? 4 : 0)}
                  stroke={c}
                  strokeWidth={r.strong ? 4 : 3}
                  strokeLinecap="round"
                  strokeOpacity={0.5}
                />
                <circle cx={X(r.a.corr)} cy={yy - (r.b ? 4 : 0)} r={r.strong ? 6 : 4} fill={c} />
                {r.b && (
                  <>
                    <line
                      x1={X(r.b.lo)}
                      x2={X(r.b.hi)}
                      y1={yy + 6}
                      y2={yy + 6}
                      stroke="#f5eef0"
                      strokeOpacity={0.35}
                      strokeWidth={1.5}
                    />
                    <circle cx={X(r.b.corr)} cy={yy + 6} r={2.5} fill="#f5eef0" />
                  </>
                )}
                <text
                  x={w}
                  y={yy + 4}
                  textAnchor="end"
                  fontSize={12}
                  fill="#e0d3d7"
                  className="font-mono"
                >
                  {r.a.corr.toFixed(2)}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      {!w && <div style={{ height: H }} />}
    </div>
  );
}

/** The link measured over each trailing year, with its 95% band. */
export function RollingLink({ rows }: { rows: LinkTests["rolling"] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const H = 300,
    L = 30,
    lo = -0.4,
    hi = 0.8;
  const X = (i: number) => L + (i / (rows.length - 1)) * (w - L - 4);
  const Y = (v: number) => 8 + ((hi - v) / (hi - lo)) * (H - 32);
  return (
    <div ref={ref}>
      {w > 0 && (
        <svg
          width={w}
          height={H}
          role="img"
          aria-label="Correlation over each trailing year, with its 95% range"
        >
          {[-0.4, 0, 0.4, 0.8].map((v) => (
            <g key={v}>
              <line
                x1={L}
                x2={w}
                y1={Y(v)}
                y2={Y(v)}
                stroke={v === 0 ? "rgba(255,255,255,0.4)" : C.faint}
              />
              <text
                x={L - 5}
                y={Y(v) + 4}
                fontSize={11}
                textAnchor="end"
                fill={C.axis}
                className="font-mono"
              >
                {v}
              </text>
            </g>
          ))}
          <path
            d={
              line([
                ...rows.map((r, i) => [X(i), Y(r.hi)] as [number, number]),
                ...rows.map((r, i) => [X(i), Y(r.lo)] as [number, number]).reverse(),
              ]) + "Z"
            }
            fill={C.IN}
            fillOpacity={0.2}
          />
          <path
            d={line(rows.map((r, i) => [X(i), Y(r.corr)]))}
            fill="none"
            stroke={C.IN}
            strokeWidth={2}
          />
          {rows.map(
            (r, i) =>
              i > 0 &&
              r.end.slice(0, 4) !== rows[i - 1].end.slice(0, 4) &&
              +r.end.slice(0, 4) % 2 === 0 && (
                <text
                  key={r.end}
                  x={X(i)}
                  y={H - 6}
                  textAnchor="middle"
                  fontSize={11}
                  fill={C.axis}
                >
                  {r.end.slice(0, 4)}
                </text>
              ),
          )}
        </svg>
      )}
      {!w && <div style={{ height: H }} />}
    </div>
  );
}

/** Where in the Nifty's day the US move shows up. */
export function DaySplit({ gap, rest }: { gap: number; rest: number }) {
  return (
    <div
      className="grid grid-cols-[1fr_3fr] text-xs"
      role="img"
      aria-label={`Correlation with the opening gap ${gap}, with the rest of the day ${rest}`}
    >
      <div className="border-l-2 pl-3 pr-2" style={{ borderColor: C.IN }}>
        <p className="font-mono text-3xl font-semibold" style={{ color: C.IN }}>
          {gap.toFixed(2)}
        </p>
        <p className="mt-1 text-ink-400">overnight, until the 9:15 open</p>
      </div>
      <div className="border-l-2 border-white/25 pl-3">
        <p className="font-mono text-3xl font-semibold text-ink-400">{rest.toFixed(2)}</p>
        <p className="mt-1 text-ink-400">the six hours after it, until the close</p>
      </div>
    </div>
  );
}
