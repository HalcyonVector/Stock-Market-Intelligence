"use client";

/** Browse safe instruments. */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, CheckCircle2, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { RatesNotice } from "@/components/invest/SafeInvestTools";
import { RISK_BG, RISK_COLORS, RISK_LABELS } from "./invest-format";

/* ─── Instruments Tab ─────────────────────────────────────────────── */
export function InstrumentsTab({ country, cur }: { country: string; cur: string }) {
  const { data } = useQuery({
    queryKey: ["instruments", country],
    queryFn: () => api.instruments(country),
  });
  const [selectedRisk, setSelectedRisk] = useState<string | null>(null);

  const instruments = data?.instruments ?? [];
  const filtered = selectedRisk
    ? instruments.filter((i: any) => i.risk === selectedRisk)
    : instruments;

  const riskLevels = [...new Set(instruments.map((i: any) => i.risk))] as string[];

  return (
    <div className="space-y-4">
      {country === "IN" && (
        <RatesNotice asOf={data?.rates_as_of} validUntil={data?.rates_valid_until} />
      )}
      {/* Risk filter pills */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setSelectedRisk(null)}
          className={cn(
            "rounded-lg px-3 py-1.5 text-xs font-medium transition border",
            !selectedRisk
              ? "bg-white/10 border-white/20 text-white"
              : "border-white/5 text-ink-400 hover:text-ink-200",
          )}
        >
          All
        </button>
        {riskLevels.map((r) => (
          <button
            key={r}
            onClick={() => setSelectedRisk(r === selectedRisk ? null : r)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-medium transition border",
              selectedRisk === r ? RISK_BG[r] : "border-white/5 text-ink-400 hover:text-ink-200",
              selectedRisk === r && RISK_COLORS[r],
            )}
          >
            {r === "zero" && <Lock className="inline mr-1" size={10} />}
            {RISK_LABELS[r] || r}
          </button>
        ))}
      </div>

      {/* Cards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((inst: any) => (
          <InstrumentCard key={inst.id} inst={inst} cur={cur} />
        ))}
      </div>

      {/* Zero-loss banner */}
      <div className="flex items-start gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
        <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-400" />
        <div>
          <p className="text-sm font-medium text-emerald-300">
            Understanding &ldquo;Zero Risk&rdquo;
          </p>
          <p className="mt-1 text-xs text-ink-400">
            Instruments marked as &ldquo;Zero Risk&rdquo; are backed by government guarantee or
            DICGC/FDIC insurance. Your principal is protected. However, returns may not beat
            inflation in all periods. &ldquo;Very Low&rdquo; risk means extremely rare chance of
            minor fluctuation — but historically no losses over 3+ months.
          </p>
        </div>
      </div>
    </div>
  );
}

function InstrumentCard({ inst, cur }: { inst: any; cur: string }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <motion.div
      layout
      className={cn(
        "rounded-2xl border p-4 transition cursor-pointer",
        RISK_BG[inst.risk] || "bg-white/5 border-white/10",
      )}
      onClick={() => setExpanded(!expanded)}
    >
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className={cn("text-xs font-semibold uppercase", RISK_COLORS[inst.risk])}>
              {inst.risk === "zero" && <Lock className="inline mr-1" size={10} />}
              {RISK_LABELS[inst.risk]}
            </span>
            <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-ink-500 uppercase">
              {inst.category}
            </span>
            <span
              className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] font-medium text-ink-400"
              title={cur === "₹" ? "India" : "United States"}
            >
              {cur === "₹" ? "IN" : "US"}
            </span>
          </div>
          <h3 className="mt-1 text-sm font-semibold text-ink-100">{inst.name}</h3>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold text-emerald-400">{inst.current_rate}%</p>
          <p
            className={cn(
              "text-[10px]",
              inst.rate_source && inst.rate_source !== "static" ? "text-blue-400" : "text-ink-500",
            )}
            title={inst.rate_source && inst.rate_source !== "static" ? inst.rate_source : undefined}
          >
            {inst.rate_source && inst.rate_source !== "static"
              ? `● live${inst.rate_as_of ? ` · ${inst.rate_as_of}` : ""}`
              : "static estimate"}
          </p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-lg bg-black/20 px-2 py-1.5">
          <p className="text-[10px] text-ink-500">Return Range</p>
          <p className="text-xs font-medium text-ink-200">
            {inst.return_range[0]}–{inst.return_range[1]}%
          </p>
        </div>
        <div className="rounded-lg bg-black/20 px-2 py-1.5">
          <p className="text-[10px] text-ink-500">Min</p>
          <p className="text-xs font-medium text-ink-200">
            {cur}
            {inst.min_investment}
          </p>
        </div>
        <div className="rounded-lg bg-black/20 px-2 py-1.5">
          <p className="text-[10px] text-ink-500">Liquidity</p>
          <p className="text-xs font-medium text-ink-200 capitalize">
            {inst.liquidity?.replace("_", " ")}
          </p>
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-3 space-y-2 border-t border-white/5 pt-3">
              <Detail label="Lock-in" value={inst.lock_in} />
              <Detail label="Ideal For" value={inst.ideal_for} />
              <Detail label="Tax Benefits" value={inst.tax_benefit} />
              <Detail label="Guarantee" value={inst.guarantee} />
              <Detail label="Compounding" value={inst.compounding} />
              {inst.rate_source && inst.rate_source !== "static" && (
                <Detail
                  label="Rate Source"
                  value={`${inst.rate_source}${inst.reference_fund ? ` — ${inst.reference_fund}` : ""}`}
                />
              )}
              <div className="mt-2 flex items-center gap-2 rounded-lg bg-emerald-500/10 px-3 py-2">
                <ExternalLink size={12} className="text-emerald-400" />
                <p className="text-xs text-emerald-300">{inst.where_to_invest}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="mt-2 text-[10px] text-ink-500 text-center">
        {expanded ? "Click to collapse" : "Click for details"}
      </p>
    </motion.div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <span className="text-[10px] font-medium text-ink-500 uppercase">{label}</span>
      <p className="text-xs text-ink-300">{value}</p>
    </div>
  );
}
