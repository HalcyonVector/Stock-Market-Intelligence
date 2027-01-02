"use client";

/** Browse safe instruments. */
import { Fragment, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { RatesNotice } from "@/components/invest/SafeInvestTools";
import { Segmented } from "@/components/ui/Segmented";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { LIQUIDITY_LABELS, RISK_LABELS } from "./invest-format";

const words = (s?: string) => String(s ?? "").replace(/_/g, " ");

export function InstrumentsTab({ country, cur }: { country: string; cur: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["instruments", country],
    queryFn: () => api.instruments(country),
  });
  const [risk, setRisk] = useState("all");

  const instruments: any[] = data?.instruments ?? [];
  const risks = [...new Set(instruments.map((i) => i.risk as string))];
  // The other country may not have the risk level that was picked.
  const shownRisk = risks.includes(risk) ? risk : "all";
  const rows = instruments.filter((i) => shownRisk === "all" || i.risk === shownRisk);
  const topRate = Math.max(1, ...instruments.map((i) => i.return_range[1]));

  return (
    <div className="panels">
      {country === "IN" && (
        <RatesNotice asOf={data?.rates_as_of} validUntil={data?.rates_valid_until} />
      )}
      <section className="glass p-4 sm:p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-ink-50">What each one pays</h2>
            <p className="text-xs text-ink-400">
              The bar is the usual range of yearly returns and the mark is today&apos;s rate. Open a
              row for lock-in, tax and where to buy.
            </p>
          </div>
          <Segmented
            label="Risk"
            options={[
              { id: "all", label: "All" },
              ...risks.map((r) => ({ id: r, label: RISK_LABELS[r] ?? r })),
            ]}
            value={shownRisk}
            onPick={setRisk}
          />
        </div>
        {rows.length ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-base-700 text-left text-xs text-ink-400">
                <th className="py-2 font-medium">Name</th>
                <th className="hidden py-2 font-medium sm:table-cell">Risk</th>
                <th className="py-2 text-right font-medium">Rate now</th>
                <th className="hidden w-[24%] px-6 py-2 font-medium md:table-cell">Usual range</th>
                <th className="hidden py-2 text-right font-medium md:table-cell">Minimum</th>
                <th className="hidden py-2 pl-6 font-medium lg:table-cell">Getting money out</th>
                <th className="w-8">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((inst) => (
                <InstrumentRow key={inst.id} inst={inst} cur={cur} topRate={topRate} />
              ))}
            </tbody>
          </table>
        ) : (
          <p className="py-10 text-center text-sm text-ink-400">
            {isLoading && "Loading rates..."}
            {isError && "The rates could not be loaded right now."}
          </p>
        )}
      </section>

      <section className="strip">
        <h2 className="text-sm font-semibold text-ink-100">What &ldquo;Zero Risk&rdquo; means</h2>
        <p className="mt-1 max-w-[90ch] text-sm text-ink-400">
          The money you put in is backed by the government or by DICGC/FDIC insurance. Returns may
          still trail inflation in some years. &ldquo;Very Low&rdquo; means a small dip is possible
          but rare, with no losses so far over periods longer than three months.
        </p>
      </section>
    </div>
  );
}

function InstrumentRow({ inst, cur, topRate }: { inst: any; cur: string; topRate: number }) {
  const [open, setOpen] = useState(false);
  const [low, high] = inst.return_range;
  const live = inst.rate_source && inst.rate_source !== "static";
  const at = (rate: number) => `${Math.min(100, (rate / topRate) * 100)}%`;
  const details: [string, string][] = [
    ["Lock-in", inst.lock_in],
    ["Good for", inst.ideal_for],
    ["Tax", inst.tax_benefit],
    ["Guarantee", inst.guarantee],
    ["Compounding", inst.compounding],
    ["Where to buy", inst.where_to_invest],
  ];
  if (live) {
    const fund = inst.reference_fund ? `, ${inst.reference_fund}` : "";
    details.push(["Rate source", `${inst.rate_source}${fund}`]);
  }

  return (
    <Fragment>
      <tr className="border-b border-base-700 hover:bg-base-800/60">
        <td className="py-2.5 pr-3">
          <button
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            className="text-left font-semibold text-ink-50 hover:text-clay-300"
          >
            {inst.name}
          </button>
          <p className="text-xs text-ink-400 first-letter:uppercase">{words(inst.category)}</p>
        </td>
        <td className="hidden py-2.5 text-ink-200 sm:table-cell">
          {RISK_LABELS[inst.risk] ?? inst.risk}
        </td>
        <td className="py-2.5 text-right">
          <span className="font-mono text-base font-semibold text-ink-50">
            {inst.current_rate}%
          </span>
          <p className="text-xs text-ink-400">
            {live ? `live${inst.rate_as_of ? `, ${inst.rate_as_of}` : ""}` : "estimate, not live"}
          </p>
        </td>
        <td className="hidden px-6 py-2.5 md:table-cell">
          <div className="relative h-2 bg-base-800">
            <span
              className="absolute inset-y-0 bg-clay-700"
              style={{ left: at(low), right: `calc(100% - ${at(high)})` }}
            />
            <span
              className="absolute -inset-y-1 w-0.5 bg-ink-50"
              style={{ left: at(inst.current_rate) }}
            />
          </div>
          <p className="mt-1 text-xs text-ink-400">
            {low}% to {high}%
          </p>
        </td>
        <td className="hidden py-2.5 text-right font-mono text-ink-200 md:table-cell">
          {cur}
          {inst.min_investment}
        </td>
        <td className="hidden py-2.5 pl-6 text-ink-200 first-letter:uppercase lg:table-cell">
          {LIQUIDITY_LABELS[inst.liquidity] ?? words(inst.liquidity)}
        </td>
        <td className="py-2.5 text-right">
          <ChevronDown
            size={16}
            aria-hidden
            className={cn("ml-auto text-ink-400 transition-transform", open && "rotate-180")}
          />
        </td>
      </tr>
      {open && (
        <tr className="border-b border-base-700 bg-base-950/60">
          <td colSpan={7} className="px-3 py-4">
            <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
              {details.map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs text-ink-400">{label}</dt>
                  <dd className="text-sm text-ink-100">{value}</dd>
                </div>
              ))}
            </dl>
          </td>
        </tr>
      )}
    </Fragment>
  );
}
