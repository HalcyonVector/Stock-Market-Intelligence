/** A year of weekly returns as a small line, with a rule at zero. */
export function Sparkline({
  values,
  width = 72,
  height = 20,
}: {
  values?: (number | null)[];
  width?: number;
  height?: number;
}) {
  const known = (values ?? []).filter((v): v is number => v != null);
  if (known.length < 2) return <span className="inline-block" style={{ width, height }} />;
  const low = Math.min(0, ...known);
  const high = Math.max(0, ...known);
  const y = (v: number) => 2 + ((high - v) / (high - low || 1)) * (height - 4);
  const points = values!
    .map((v, i) => (v == null ? null : `${(i * width) / (values!.length - 1)},${y(v).toFixed(1)}`))
    .filter(Boolean)
    .join(" ");
  return (
    <svg width={width} height={height} className="inline-block align-middle" aria-hidden>
      <line x1={0} x2={width} y1={y(0)} y2={y(0)} className="stroke-ink-700" />
      <polyline points={points} fill="none" className="stroke-clay-300" strokeWidth={1.4} />
    </svg>
  );
}
