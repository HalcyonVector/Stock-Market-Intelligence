"use client";

/** Build a deposit ladder. */
import { useState, useEffect } from "react";
import { BentoCard } from "@/components/ui/BentoCard";
import { NumField, Select, fmtMoney } from "./ToolFields";

/* ── 2. FD / CD ladder ───────────────────────────────────────────── */
export function LadderTab({ country, cur }: { country: "IN" | "US"; cur: string }) {
  const india = country === "IN";
  const [total, setTotal] = useState(india ? 500000 : 25000);
  const [rungs, setRungs] = useState(5);
  const [rates, setRates] = useState<number[]>(
    india ? [6.6, 6.8, 7.0, 7.0, 6.75] : [4.3, 4.1, 4.0, 3.9, 3.9],
  );
  useEffect(() => {
    setTotal(india ? 500000 : 25000);
    setRates(india ? [6.6, 6.8, 7.0, 7.0, 6.75] : [4.3, 4.1, 4.0, 3.9, 3.9]);
  }, [india]);

  const each = total / rungs;
  const rows = Array.from({ length: rungs }, (_, i) => {
    const yrs = i + 1;
    const rate = rates[i] ?? rates[rates.length - 1];
    // Quarterly compounding, as most Indian bank FDs and many US CDs do.
    const value = each * Math.pow(1 + rate / 400, yrs * 4);
    return { yrs, rate, value };
  });
  const totalValue = rows.reduce((s, r) => s + r.value, 0);
  const deposit = india ? "FD" : "CD";

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <BentoCard
        span=""
        title={`${deposit} ladder`}
        subtitle="Split one deposit into several with staggered maturities"
      >
        <div className="space-y-3">
          <NumField
            label="Total to invest"
            value={total}
            onChange={setTotal}
            step={india ? 10000 : 1000}
            suffix={cur}
          />
          <Select
            label="Number of rungs"
            value={rungs}
            onChange={setRungs}
            options={[2, 3, 4, 5].map((n) => ({
              value: n,
              label: `${n} (maturing every year for ${n} years)`,
            }))}
          />
          <div className="grid grid-cols-2 gap-2">
            {rows.map((r, i) => (
              <NumField
                key={i}
                label={`${r.yrs}-year rate`}
                value={rates[i]}
                step={0.05}
                suffix="%"
                onChange={(v) => setRates((prev) => prev.map((x, j) => (j === i ? v : x)))}
              />
            ))}
          </div>
          <p className="text-[10px] text-ink-500">
            Defaults are typical {india ? "large-bank" : "online-bank"} rates; check your
            bank&apos;s current card.
          </p>
        </div>
      </BentoCard>
      <BentoCard span="" title="Your ladder" className="lg:col-span-2">
        <div className="space-y-2">
          {rows.map((r) => (
            <div key={r.yrs} className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
              <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-emerald-500/15 text-sm font-bold text-emerald-300">
                {r.yrs}y
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-ink-200">
                  {fmtMoney(each, cur)} in a {r.yrs}-year {deposit} at {r.rate}%
                </p>
                <div className="mt-1 h-1.5 rounded-full bg-white/5">
                  <div
                    className="h-1.5 rounded-full bg-emerald-500/60"
                    style={{ width: `${(r.yrs / rungs) * 100}%` }}
                  />
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums text-emerald-400">
                  {fmtMoney(r.value, cur)}
                </p>
                <p className="text-[10px] text-ink-500">at maturity</p>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-3 text-sm">
          <span className="text-ink-400">Total if each rung is held to maturity</span>
          <span className="font-semibold text-ink-100">{fmtMoney(totalValue, cur)}</span>
        </div>
        <p className="mt-3 text-xs text-ink-400">
          Why ladder: some money becomes available every year without breaking a deposit (no
          penalty), and when a rung matures you re-invest it as a new {rungs}-year {deposit}, so you
          keep catching the longer-term rate. If rates rise, only part of your money was locked at
          the old rate.
        </p>
      </BentoCard>
    </div>
  );
}
