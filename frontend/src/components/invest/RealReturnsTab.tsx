"use client";

/** Returns after tax and inflation. */
import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Info } from "lucide-react";
import { api } from "@/lib/api";
import { BentoCard } from "@/components/ui/BentoCard";
import { cn } from "@/lib/utils";
import { TAX_KIND, TAX_LABEL, type TaxKind, afterTax } from "./after-tax";
import { NumField, Select, fmtMoney } from "./ToolFields";

export function RealReturnsTab({ country, cur }: { country: "IN" | "US"; cur: string }) {
  const { data } = useQuery({
    queryKey: ["instruments", country],
    queryFn: () => api.instruments(country),
  });
  const india = country === "IN";
  const [amount, setAmount] = useState(india ? 100000 : 10000);
  const [years, setYears] = useState(5);
  const [slab, setSlab] = useState(india ? 10 : 12);
  const [inflation, setInflation] = useState(india ? 5 : 3);
  useEffect(() => {
    setAmount(india ? 100000 : 10000);
    setSlab(india ? 10 : 12);
    setInflation(india ? 5 : 3);
  }, [india]);

  const usLtcg = slab <= 12 ? 0 : slab >= 35 ? 0.2 : 0.15;
  const rows = useMemo(() => {
    const list: any[] = data?.instruments ?? [];
    return list
      .filter((i) => typeof i.current_rate === "number" && i.current_rate > 0)
      .map((i) => {
        const kind: TaxKind = TAX_KIND[i.id] ?? (india ? "slab" : "us_interest");
        const { fv, annual } = afterTax(kind, i.current_rate, years, amount, slab, usLtcg);
        const real = ((1 + annual / 100) / (1 + inflation / 100) - 1) * 100;
        const todays = fv / Math.pow(1 + inflation / 100, years);
        return {
          id: i.id,
          name: i.name,
          rate: i.current_rate,
          kind,
          annual,
          real,
          fv,
          todays,
          risk: i.risk,
        };
      })
      .sort((a, b) => b.real - a.real);
  }, [data, years, amount, slab, inflation, india, usLtcg]);

  const slabs = india
    ? [0, 5, 10, 15, 20, 30].map((v) => ({
        value: v,
        label: `${v}%${v === 0 ? " (income under ₹12.75L)" : ""}`,
      }))
    : [10, 12, 22, 24, 32, 35, 37].map((v) => ({ value: v, label: `${v}% federal bracket` }));

  return (
    <div className="space-y-4">
      <BentoCard
        span=""
        title="What you actually keep"
        subtitle="After tax, and in today's money after inflation"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <NumField
            label="Amount invested"
            value={amount}
            onChange={setAmount}
            step={india ? 10000 : 1000}
            suffix={cur}
          />
          <NumField
            label="Years"
            value={years}
            onChange={(v) => setYears(Math.min(40, Math.max(1, v)))}
            min={1}
          />
          <Select
            label={india ? "Your tax slab (new regime)" : "Your tax bracket"}
            value={slab}
            options={slabs}
            onChange={setSlab}
          />
          <NumField
            label="Inflation"
            value={inflation}
            onChange={setInflation}
            step={0.5}
            suffix="% / yr"
            hint={
              india
                ? "India's CPI has averaged ~5% over the last decade"
                : "US CPI long-run average is ~3%"
            }
          />
        </div>
      </BentoCard>

      <BentoCard
        span=""
        title={`${fmtMoney(amount, cur)} for ${years} year${years > 1 ? "s" : ""}`}
        subtitle="Sorted by real (after-inflation) return"
      >
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wide text-ink-500">
                <th className="px-2 py-2 font-medium">Instrument</th>
                <th className="px-2 py-2 text-right font-medium">Rate</th>
                <th className="px-2 py-2 text-right font-medium">After tax</th>
                <th className="px-2 py-2 text-right font-medium">After inflation</th>
                <th className="px-2 py-2 text-right font-medium">You get</th>
                <th className="px-2 py-2 text-right font-medium">In today&apos;s money</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-white/5">
                  <td className="px-2 py-2">
                    <div className="font-medium text-ink-200">{r.name}</div>
                    <div className="text-[10px] text-ink-500">{TAX_LABEL[r.kind as TaxKind]}</div>
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-ink-300">
                    {r.rate.toFixed(2)}%
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums text-ink-200">
                    {r.annual.toFixed(2)}%
                  </td>
                  <td
                    className={cn(
                      "px-2 py-2 text-right font-semibold tabular-nums",
                      r.real >= 0 ? "text-emerald-400" : "text-red-400",
                    )}
                  >
                    {r.real >= 0 ? "+" : ""}
                    {r.real.toFixed(2)}%
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-ink-200">
                    {fmtMoney(r.fv, cur)}
                  </td>
                  <td className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-ink-400">
                    {fmtMoney(r.todays, cur)}
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan={6} className="px-2 py-8 text-center text-xs text-ink-500">
                    Loading instruments…
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex gap-2 text-[11px] text-ink-500">
          <Info size={13} className="mt-0.5 shrink-0" />
          Simplified: interest is taxed each year at your rate; equity funds pay 12.5% on gains
          above ₹1.25 lakh when sold after a year (
          {india ? "20% before" : "US: 0/15/20% by bracket"}). Market-linked rates are estimates,
          not guarantees. Surcharge, cess and old-regime deductions are ignored.
        </p>
      </BentoCard>
    </div>
  );
}
