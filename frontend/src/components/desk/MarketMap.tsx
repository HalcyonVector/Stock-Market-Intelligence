"use client";
import Link from "next/link";
import { treemap } from "@/lib/treemap";
import { pct } from "@/lib/utils";
import { useWidth } from "@/lib/useWidth";

export type MapStock = {
  symbol: string;
  name: string;
  price: number;
  change_pct: number;
  market_cap: number;
};

const FLAT = [107, 74, 56];
const RISING = [63, 154, 99];
const FALLING = [214, 69, 47];

/** Brown at no change, full green or red from a 3% move. */
export function moveColour(change: number): string {
  const strength = Math.sqrt(Math.min(1, Math.abs(change) / 3));
  const target = change >= 0 ? RISING : FALLING;
  return `rgb(${FLAT.map((c, i) => Math.round(c + (target[i] - c) * strength)).join(" ")})`;
}

// Square roots keep the largest companies from hiding everyone else.
const size = (s: MapStock) => Math.sqrt(s.market_cap || 0);
const sectorSize = (stocks: MapStock[]) => stocks.reduce((sum, s) => sum + size(s), 0);
const HEADER = 20;

/** US stocks as tiles grouped by sector: size is company size, colour is today's move. */
export function MarketMap({
  sectors,
  height: wideHeight,
}: {
  sectors: Record<string, MapStock[]>;
  height: number;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  // Narrow screens need a taller map for the names to fit.
  const height = width > 0 && width < 640 ? Math.max(720, wideHeight) : wideHeight;
  const groups = treemap(Object.entries(sectors), ([, stocks]) => sectorSize(stocks), {
    x: 0,
    y: 0,
    w: width,
    h: height,
  });

  return (
    <div ref={ref} className="relative min-w-0 overflow-hidden" style={{ height }}>
      {groups.map(({ item: [sector, stocks], ...box }) => {
        const named = box.w > 90;
        const head = named ? HEADER : 2;
        const tiles = treemap(stocks, size, { x: 0, y: 0, w: box.w - 6, h: box.h - head - 4 });
        return (
          <div
            key={sector}
            role="group"
            aria-label={sector}
            className="absolute"
            style={{ left: box.x, top: box.y, width: box.w, height: box.h }}
          >
            {named && <p className="truncate pr-2 text-xs leading-5 text-ink-300">{sector}</p>}
            {tiles.map(({ item: s, x, y, w, h }) => {
              const fits = w > 44 && h > 30;
              const type = Math.min(24, w / 4.3, h / 2.7);
              return (
                <Link
                  key={s.symbol}
                  href={`/stock/${s.symbol}`}
                  title={`${s.name}: $${s.price?.toFixed(2)}, ${pct(s.change_pct)}, worth $${((s.market_cap || 0) / 1e9).toFixed(0)}B`}
                  aria-label={`${s.symbol} ${pct(s.change_pct)}`}
                  className="absolute flex flex-col items-center justify-center overflow-hidden leading-tight text-ink-50 outline-2 -outline-offset-2 outline-clay-300 hover:outline focus-visible:outline"
                  style={{
                    left: x,
                    top: y + head,
                    width: Math.max(0, w - 2),
                    height: Math.max(0, h - 2),
                    background: moveColour(s.change_pct),
                  }}
                >
                  {fits && (
                    <>
                      <span className="font-bold" style={{ fontSize: Math.max(11, type) }}>
                        {s.symbol}
                      </span>
                      <span style={{ fontSize: Math.max(11, type * 0.68) }}>
                        {pct(s.change_pct)}
                      </span>
                    </>
                  )}
                </Link>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
