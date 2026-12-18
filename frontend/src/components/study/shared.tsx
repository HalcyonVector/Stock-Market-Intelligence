"use client";
import { useEffect, useRef, useState } from "react";

export type Market = "US" | "IN";
export type Stock = { symbol: string; market: Market; sector: string; return_pct: number; volatility_pct: number; max_drawdown_pct: number };
export type Range = { corr: number; lo: number; hi: number; sessions: number };

export const C = { US: "#60a5fa", IN: "#f59e0b", axis: "#a9969b", faint: "rgba(255,255,255,0.10)" };
export const MKT = { US: "US", IN: "India" };

export const signed = (v: number | null | undefined, d = 1) => (v == null ? "n/a" : `${+v.toFixed(d) > 0 ? "+" : ""}${v.toFixed(d)}%`);
export const date = (d: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) =>
  new Date(d + "T00:00:00Z").toLocaleDateString(undefined, { ...o, timeZone: "UTC" });
export const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
export const line = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** Width of an element, so charts are drawn at real pixel size (text stays
 *  readable on phones instead of scaling down with the drawing). */
export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

/** A section of the article: a question, its short answer, then the evidence. */
export function Section({ id, title, children, lead }: { id: string; title: string; lead: React.ReactNode; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="border-t border-white/10 pt-8">
      <h2 id={id} className="max-w-[22ch] text-balance text-2xl font-semibold leading-tight tracking-tight sm:text-3xl">{title}</h2>
      <div className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-ink-300">{lead}</div>
      <div className="mt-6">{children}</div>
    </section>
  );
}

export const Note = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-4 max-w-[90ch] text-xs leading-relaxed text-ink-500">{children}</p>
);
export const B = ({ c, children }: { c?: string; children: React.ReactNode }) => (
  <strong className="font-semibold" style={{ color: c ?? "#f5eef0" }}>{children}</strong>
);
