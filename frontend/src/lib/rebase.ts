type Close = { ts: string; close: number | null };
export type RebasedPoint = { t: string } & Record<string, number | string | null>;

/** Puts several price histories on one chart: joined by date, each starting at
 *  100 on the first day they all have begun. Markets close on different days, so
 *  a day one of them was shut is null for that stock. */
export function rebaseTo100(series: { symbol: string; candles: Close[] }[]): RebasedPoint[] {
  const usable = series
    .map(({ symbol, candles }) => ({
      symbol,
      closes: new Map(
        candles.filter((c) => c.close).map((c) => [String(c.ts).slice(0, 10), c.close as number]),
      ),
    }))
    .filter((s) => s.closes.size > 0);
  if (!usable.length) return [];

  const firstDay = (closes: Map<string, number>) => [...closes.keys()].sort()[0];
  const start = usable.map((s) => firstDay(s.closes)).sort()[usable.length - 1];
  const days = [...new Set(usable.flatMap((s) => [...s.closes.keys()]))]
    .filter((d) => d >= start)
    .sort();
  const base = new Map(
    usable.map((s) => [s.symbol, s.closes.get(days.find((d) => s.closes.has(d)) ?? "")]),
  );

  return days.map((t) => {
    const point: RebasedPoint = { t };
    for (const { symbol, closes } of usable) {
      const close = closes.get(t);
      const from = base.get(symbol);
      point[symbol] = close && from ? (close / from) * 100 : null;
    }
    return point;
  });
}
